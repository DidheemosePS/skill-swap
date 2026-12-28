import base64
import hashlib
from urllib.parse import parse_qs, urlparse
import httpx2
import pytest
from sqlmodel import func, select
from app.core.security import SESSION_COOKIE, hash_session_token
from app.models.user import AuthAccount, AuthProvider, AuthSession, User
from app.services.auth import github as github_auth
from app.services.auth.flow import APP_URL

APP = APP_URL.rstrip("/")
LOGIN = "/api/v1/auth/github/login"
CALLBACK = "/api/v1/auth/github/callback"
PROFILE = {"id": 4821377, "login": "ana-lima", "name": "Ana Lima", "email": None,
           "avatar_url": "https://avatars.example/u/4821377", "html_url": "https://github.com/ana-lima"}


class FakeGitHub:
    """Stands in for GitHub's token endpoint and its /user API. Each side answers with the settings below."""
    token = {}
    profile = {}
    token_request = {}
    profile_headers = {}

    @classmethod
    def reset(cls):
        cls.token = {"status": 200, "json": {"access_token": "gho_secret", "token_type": "bearer"}}
        cls.profile = {"status": 200, "json": dict(PROFILE)}
        cls.token_request, cls.profile_headers = {}, {}

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass

    @staticmethod
    def _answer(setting):
        if setting.get("fail"):
            raise httpx2.ConnectError("GitHub unreachable")
        if "text" in setting:
            return httpx2.Response(setting["status"], text=setting["text"])  # not JSON
        return httpx2.Response(setting["status"], json=setting["json"])

    async def post(self, url, data=None, headers=None, **kwargs):
        FakeGitHub.token_request = {"url": url, "data": data, "headers": headers or {}}
        return self._answer(FakeGitHub.token)

    async def get(self, url, headers=None, **kwargs):
        FakeGitHub.profile_headers = headers or {}
        return self._answer(FakeGitHub.profile)


@pytest.fixture(autouse=True)
def fake_github(monkeypatch):
    FakeGitHub.reset()
    monkeypatch.setattr(github_auth.httpx2, "AsyncClient", FakeGitHub)


async def start_login(client, return_to=None):
    return await client.get(LOGIN, params={"return_to": return_to} if return_to is not None else {})


async def sign_in(client, return_to="/dashboard"):
    """The whole round trip: login sets the cookies, the browser keeps them, GitHub sends it back with the state."""
    login = await start_login(client, return_to)
    state = parse_qs(urlparse(login.headers["location"]).query)["state"][0]
    return await client.get(CALLBACK, params={"code": "c", "state": state})


def error_of(response):
    return parse_qs(urlparse(response.headers["location"]).query).get("error", [None])[0]


async def github_accounts(session, account_id=str(PROFILE["id"])):
    return (await session.exec(select(AuthAccount).where(
        AuthAccount.provider == AuthProvider.GITHUB, AuthAccount.provider_account_id == account_id))).all()


async def assert_sent_back_to_login(session, response, error):
    assert response.status_code in (302, 303)
    assert response.headers["location"].startswith(f"{APP}/login?")
    assert error_of(response) == error
    assert SESSION_COOKIE not in response.cookies
    assert (await session.exec(select(func.count()).select_from(User))).one() == 0


# Login

def test_login_redirects_to_github_with_state_and_a_pkce_challenge(api):
    async def body(client, session):
        r = await start_login(client, "/sessions")
        assert r.status_code == 303
        url = urlparse(r.headers["location"])
        assert f"{url.scheme}://{url.netloc}{url.path}" == "https://github.com/login/oauth/authorize"
        query = parse_qs(url.query)
        assert query["client_id"] == [str(github_auth.GITHUB_CLIENT_ID)]
        assert query["redirect_uri"] == [str(github_auth.GITHUB_REDIRECT_URI)]
        assert query["scope"] == ["read:user"]  # the public profile only, never the email
        assert query["state"] == [r.cookies["oauth_state"]]
        assert query["code_challenge_method"] == ["S256"]
        verifier = r.cookies["oauth_verifier"]
        expected = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        assert query["code_challenge"] == [expected]
        assert r.cookies["return_to"].strip('"') == "/sessions"  # the cookie jar may quote the value
    api(body)


@pytest.mark.parametrize("bad", ["//evil.com", "https://evil.com", "evil.com", ""])
def test_login_replaces_an_off_site_return_to(api, bad):
    async def body(client, session):
        done = await sign_in(client, bad)
        assert done.headers["location"] == f"{APP}/dashboard"
    api(body)


def test_unknown_providers_are_refused(api):
    async def body(client, session):
        assert (await client.get("/api/v1/auth/facebook/login")).status_code == 422
        assert (await client.get("/api/v1/auth/facebook/callback")).status_code == 422
    api(body)


# Callback: success

def test_first_sign_in_creates_the_member_the_account_and_a_working_session(api):
    async def body(client, session):
        r = await sign_in(client, "/sessions")
        assert r.status_code == 303
        assert r.headers["location"] == f"{APP}/sessions"
        token = r.cookies[SESSION_COOKIE]

        # Only the hash is stored, never the cookie value itself.
        row = await session.get(AuthSession, hash_session_token(token))
        assert row is not None and row.revoked_at is None

        # The account is found by GitHub's numeric id; the login, link and avatar come from the profile.
        (account,) = await github_accounts(session)
        assert (account.username, account.url, account.show_on_profile) == ("ana-lima", "https://github.com/ana-lima", False)
        assert account.user_id == row.user_id

        client.cookies.clear()
        client.cookies.set(SESSION_COOKIE, token)
        me = await client.get("/api/v1/users/me")
        assert me.status_code == 200
        assert me.json() == {"id": row.user_id, "name": "Ana Lima", "avatar_url": PROFILE["avatar_url"], "is_onboarded": False}
    api(body)


def test_a_member_without_a_display_name_or_public_email_is_named_by_login(api):
    async def body(client, session):
        FakeGitHub.profile["json"] = {**PROFILE, "name": None, "email": None}
        assert (await sign_in(client)).status_code == 303
        (account,) = await github_accounts(session)
        assert (await session.get(User, account.user_id)).name == "ana-lima"
    api(body)


def test_signing_in_again_reuses_the_member_even_after_a_rename(api):
    async def body(client, session):
        await sign_in(client)
        FakeGitHub.profile["json"] = {**PROFILE, "login": "ana-renamed"}  # same id, new login
        await sign_in(client)
        (account,) = await github_accounts(session)
        sessions = (await session.exec(select(func.count()).select_from(AuthSession).where(AuthSession.user_id == account.user_id))).one()
        assert sessions == 2  # one per sign-in, so signing out on one device leaves the other signed in
        assert (await session.exec(select(func.count()).select_from(User))).one() == 1
    api(body)


def test_the_same_number_at_google_is_a_different_account(api):
    async def body(client, session):
        google = User(name="Someone Else")
        google.auth_accounts.append(AuthAccount(provider=AuthProvider.GOOGLE, provider_account_id=str(PROFILE["id"]), username="x@example.com"))
        session.add(google)
        await session.commit()
        await sign_in(client)
        assert (await session.exec(select(func.count()).select_from(User))).one() == 2
    api(body)


def test_the_token_request_carries_the_secret_the_code_and_the_pkce_verifier(api):
    async def body(client, session):
        login = await start_login(client)
        state = parse_qs(urlparse(login.headers["location"]).query)["state"][0]
        await client.get(CALLBACK, params={"code": "the-code", "state": state})
        sent = FakeGitHub.token_request
        assert sent["url"] == "https://github.com/login/oauth/access_token"
        assert sent["headers"].get("Accept") == "application/json"  # without it GitHub answers form-encoded text
        assert sent["data"]["code"] == "the-code"
        assert sent["data"]["code_verifier"] == login.cookies["oauth_verifier"]
        assert sent["data"]["client_secret"] == github_auth.GITHUB_CLIENT_SECRET
        assert FakeGitHub.profile_headers["Authorization"] == "Bearer gho_secret"
    api(body)


def test_temporary_cookies_are_cleared_after_sign_in(api):
    async def body(client, session):
        r = await sign_in(client)
        cleared = [c for c in r.headers.get_list("set-cookie") if "Max-Age=0" in c]
        for name in ("oauth_state", "return_to", "oauth_verifier"):
            assert any(c.startswith(f"{name}=") for c in cleared)
    api(body)


# Callback: refused before GitHub is called

def test_a_state_mismatch_is_refused(api):
    async def body(client, session):
        await start_login(client)
        r = await client.get(CALLBACK, params={"code": "c", "state": "forged"})
        await assert_sent_back_to_login(session, r, "state")
        assert FakeGitHub.token_request == {}  # GitHub was never asked
    api(body)


def test_a_missing_state_cookie_is_refused(api):
    async def body(client, session):
        client.cookies.set("oauth_verifier", "v" * 64)
        await assert_sent_back_to_login(session, await client.get(CALLBACK, params={"code": "c", "state": "s1"}), "state")
    api(body)


def test_a_missing_verifier_cookie_is_refused(api):
    async def body(client, session):
        client.cookies.set("oauth_state", "s1")
        await assert_sent_back_to_login(session, await client.get(CALLBACK, params={"code": "c", "state": "s1"}), "state")
        assert FakeGitHub.token_request == {}
    api(body)


def test_cancelling_at_github_returns_to_login(api):
    async def body(client, session):
        r = await client.get(CALLBACK, params={"error": "access_denied"})
        await assert_sent_back_to_login(session, r, "github")
    api(body)


def test_a_callback_without_a_code_returns_to_login(api):
    async def body(client, session):
        login = await start_login(client)
        state = parse_qs(urlparse(login.headers["location"]).query)["state"][0]
        await assert_sent_back_to_login(session, await client.get(CALLBACK, params={"state": state}), "github")
    api(body)


# Callback: GitHub misbehaves. Every case ends on the login page, never on a raw error.

TOKEN_FAILURES = {
    "token endpoint answers 500": {"status": 500, "json": {}},
    "200 with an error and no token": {"status": 200, "json": {"error": "bad_verification_code"}},
    "200 with a body that is not JSON": {"status": 200, "text": "access_token=abc&token_type=bearer"},
    "token endpoint unreachable": {"status": 200, "json": {}, "fail": True},
}


@pytest.mark.parametrize("setting", TOKEN_FAILURES.values(), ids=TOKEN_FAILURES.keys())
def test_a_failed_token_exchange_returns_to_login(api, setting):
    async def body(client, session):
        FakeGitHub.token = setting
        await assert_sent_back_to_login(session, await sign_in(client), "github")
        assert FakeGitHub.profile_headers == {}  # the profile was never asked for
    api(body)


PROFILE_FAILURES = {
    "profile answers 401": {"status": 401, "json": {"message": "Bad credentials"}},
    "profile answers 500": {"status": 500, "json": {}},
    "profile is not JSON": {"status": 200, "text": "<html>oops</html>"},
    "profile unreachable": {"status": 200, "json": {}, "fail": True},
}


@pytest.mark.parametrize("setting", PROFILE_FAILURES.values(), ids=PROFILE_FAILURES.keys())
def test_a_failed_profile_fetch_returns_to_login_and_creates_nobody(api, setting):
    async def body(client, session):
        FakeGitHub.profile = setting
        await assert_sent_back_to_login(session, await sign_in(client), "github")
    api(body)
