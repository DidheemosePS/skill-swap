from urllib.parse import parse_qs, urlparse
import httpx2
import jwt
import pytest
from sqlmodel import func, select
from app.core.security import SESSION_COOKIE, hash_session_token
from app.models.user import AuthAccount, AuthSession, User
from app.services import google_auth

APP = google_auth.APP_URL.rstrip("/")
GOOGLE_USER = {"sub": "google-ana-1", "email": "ana@example.com", "name": "Ana Lima", "picture": None}


class FakeGoogle:
    """Stands in for Google's token endpoint; `status` and `fail` set how it answers."""
    status = 200
    fail = False

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass

    async def post(self, *args, **kwargs):
        if FakeGoogle.fail:
            raise httpx2.ConnectError("Google unreachable")
        return httpx2.Response(FakeGoogle.status, json={"id_token": "signed-by-google"})


@pytest.fixture(autouse=True)
def fake_google(monkeypatch):
    FakeGoogle.status, FakeGoogle.fail = 200, False
    monkeypatch.setattr(google_auth.httpx2, "AsyncClient", FakeGoogle)
    monkeypatch.setattr(google_auth.jwts_client, "get_signing_key_from_jwt", lambda token: type("Key", (), {"key": "k"})())
    monkeypatch.setattr(google_auth.jwt, "decode", lambda *args, **kwargs: dict(GOOGLE_USER))


async def start_login(client, return_to=None):
    params = {"return_to": return_to} if return_to is not None else {}
    return await client.get("/api/v1/auth/google/login", params=params)


async def finish_login(client, state="s1", return_to="/dashboard"):
    """The browser coming back from Google with the cookies the login step set."""
    client.cookies.set("oauth_state", "s1")
    if return_to is not None:
        client.cookies.set("return_to", return_to)
    return await client.get("/api/v1/auth/callback", params={"code": "c", "state": state})


def error_of(response):
    return parse_qs(urlparse(response.headers["location"]).query).get("error", [None])[0]


# Login

def test_login_redirects_to_google_with_state_and_return_to(api):
    async def body(client, session):
        r = await start_login(client, "/sessions")
        assert r.status_code == 303
        assert r.headers["location"].startswith("https://accounts.google.com/")
        state = parse_qs(urlparse(r.headers["location"]).query)["state"][0]
        assert r.cookies["oauth_state"] == state

        # Back from Google with the cookies the browser kept, the member lands where they started.
        done = await client.get("/api/v1/auth/callback", params={"code": "c", "state": state})
        assert done.headers["location"] == f"{APP}/sessions"

    api(body)


@pytest.mark.parametrize("bad", ["//evil.com", "https://evil.com", "evil.com", ""])
def test_login_replaces_an_off_site_return_to(api, bad):
    async def body(client, session):
        state = parse_qs(urlparse((await start_login(client, bad)).headers["location"]).query)["state"][0]
        done = await client.get("/api/v1/auth/callback", params={"code": "c", "state": state})
        assert done.headers["location"] == f"{APP}/dashboard"

    api(body)


def test_github_is_not_available_yet_and_unknown_providers_are_refused(api):
    async def body(client, session):
        assert (await client.get("/api/v1/auth/github/login")).status_code == 501
        assert (await client.get("/api/v1/auth/facebook/login")).status_code == 422

    api(body)


# Callback

def test_first_sign_in_creates_the_member_and_a_working_session(api):
    async def body(client, session):
        r = await finish_login(client, return_to="/sessions")
        assert r.status_code == 303
        assert r.headers["location"] == f"{APP}/sessions"
        token = r.cookies[SESSION_COOKIE]

        # Only the hash is stored, never the cookie value itself.
        row = await session.get(AuthSession, hash_session_token(token))
        assert row is not None and row.revoked_at is None
        assert await session.get(AuthSession, token) is None

        client.cookies.clear()
        client.cookies.set(SESSION_COOKIE, token)
        me = await client.get("/api/v1/users/me")
        assert me.status_code == 200
        assert me.json() == {"id": row.user_id, "name": "Ana Lima", "avatar_url": None, "is_onboarded": False}

    api(body)


def test_signing_in_again_reuses_the_member(api):
    async def body(client, session):
        await finish_login(client)
        await finish_login(client)
        accounts = (await session.exec(select(AuthAccount).where(AuthAccount.provider_account_id == GOOGLE_USER["sub"]))).all()
        assert len(accounts) == 1
        sessions = (await session.exec(select(func.count()).select_from(AuthSession).where(AuthSession.user_id == accounts[0].user_id))).one()
        assert sessions == 2  # one per sign-in, so signing out on one device leaves the other signed in

    api(body)


def test_a_missing_return_to_cookie_falls_back_to_the_dashboard(api):
    async def body(client, session):
        r = await finish_login(client, return_to=None)
        assert r.headers["location"] == f"{APP}/dashboard"

    api(body)


def test_a_tampered_return_to_cookie_stays_on_site(api):
    async def body(client, session):
        r = await finish_login(client, return_to="//evil.com")
        assert r.headers["location"] == f"{APP}/dashboard"

    api(body)


def test_temporary_cookies_are_cleared_after_sign_in(api):
    async def body(client, session):
        r = await finish_login(client)
        cleared = [c for c in r.headers.get_list("set-cookie") if "Max-Age=0" in c]
        assert any(c.startswith("oauth_state=") for c in cleared)
        assert any(c.startswith("return_to=") for c in cleared)

    api(body)


async def assert_sent_back_to_login(client, session, response, error):
    assert response.status_code in (302, 303)
    assert response.headers["location"].startswith(f"{APP}/login?")
    assert error_of(response) == error
    assert SESSION_COOKIE not in response.cookies
    assert (await session.exec(select(func.count()).select_from(User))).one() == 0


def test_a_state_mismatch_is_refused(api):
    async def body(client, session):
        await assert_sent_back_to_login(client, session, await finish_login(client, state="forged"), "state")

    api(body)


def test_a_missing_state_cookie_is_refused(api):
    async def body(client, session):
        r = await client.get("/api/v1/auth/callback", params={"code": "c", "state": "s1"})
        await assert_sent_back_to_login(client, session, r, "state")

    api(body)


def test_cancelling_at_google_returns_to_login(api):
    async def body(client, session):
        r = await client.get("/api/v1/auth/callback", params={"error": "access_denied"})
        await assert_sent_back_to_login(client, session, r, "google")

    api(body)


def test_a_failed_token_exchange_returns_to_login(api):
    async def body(client, session):
        FakeGoogle.status = 400
        await assert_sent_back_to_login(client, session, await finish_login(client), "google")

    api(body)


def test_google_unreachable_returns_to_login(api):
    async def body(client, session):
        FakeGoogle.fail = True
        await assert_sent_back_to_login(client, session, await finish_login(client), "google")

    api(body)


def test_an_invalid_google_token_returns_to_login(api, monkeypatch):
    def refuse(*args, **kwargs):
        raise jwt.InvalidAudienceError("wrong audience")

    monkeypatch.setattr(google_auth.jwt, "decode", refuse)

    async def body(client, session):
        await assert_sent_back_to_login(client, session, await finish_login(client), "google")

    api(body)


# Sign-out

def test_sign_out_revokes_the_session_and_clears_the_cookie(api):
    async def body(client, session):
        token = (await finish_login(client)).cookies[SESSION_COOKIE]
        client.cookies.clear()
        client.cookies.set(SESSION_COOKIE, token)

        r = await client.post("/api/v1/auth/sign-out")
        assert r.status_code == 204
        assert r.content == b""
        assert any(c.startswith(f"{SESSION_COOKIE}=") and "Max-Age=0" in c for c in r.headers.get_list("set-cookie"))

        row = await session.get(AuthSession, hash_session_token(token))
        await session.refresh(row)
        assert row.revoked_at is not None

        # The old cookie no longer works, even if the browser kept it.
        client.cookies.set(SESSION_COOKIE, token)
        assert (await client.get("/api/v1/users/me")).status_code == 401

    api(body)


def test_sign_out_without_a_session_still_succeeds(api):
    async def body(client, session):
        assert (await client.post("/api/v1/auth/sign-out")).status_code == 204

    api(body)


def test_sign_out_is_not_a_get(api):
    async def body(client, session):
        assert (await client.get("/api/v1/auth/sign-out")).status_code == 405

    api(body)
