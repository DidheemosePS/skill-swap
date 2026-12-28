from urllib.parse import parse_qs, urlparse
import pytest
from sqlmodel import func, select
from app.core.security import SESSION_COOKIE
from app.services.accounts import link_account
from app.models.user import AuthAccount, AuthProvider, AuthSession, User
from tests.api.test_github_auth import APP, PROFILE, FakeGitHub, fake_github, github_accounts, error_of  # noqa: F401
from tests.api.test_skills import sign_in

START = "/api/v1/auth/github/connect"
CALLBACK = "/api/v1/auth/github/callback"
SETTINGS = f"{APP}/settings?tab=account"
GH_ID = str(PROFILE["id"])


async def connect(client):
    """Start the connect, then come back from GitHub with the state the start handed out."""
    start = await client.get(START)
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
    return await client.get(CALLBACK, params={"code": "c", "state": state})


async def counts(session):
    users = (await session.exec(select(func.count()).select_from(User))).one()
    sessions = (await session.exec(select(func.count()).select_from(AuthSession))).one()
    return users, sessions


def add_github(session, user_id, account_id=GH_ID):
    session.add(AuthAccount(user_id=user_id, provider=AuthProvider.GITHUB, provider_account_id=account_id, username="x"))


# Start

def test_start_needs_a_session(api):
    async def body(client, session):
        assert (await client.get(START)).status_code == 401
    api(body)


def test_start_with_an_unknown_provider_gets_422(api):
    async def body(client, session):
        await sign_in(client, session)
        assert (await client.get("/api/v1/auth/facebook/connect")).status_code == 422
    api(body)


@pytest.mark.parametrize("provider,host", [("github", "github.com"), ("google", "accounts.google.com")])
def test_start_goes_to_the_provider_with_the_connect_intent(api, provider, host):
    async def body(client, session):
        await sign_in(client, session)
        r = await client.get(f"/api/v1/auth/{provider}/connect")
        assert r.status_code == 303
        assert urlparse(r.headers["location"]).netloc == host
        assert r.cookies["oauth_intent"] == "connect"
        assert r.cookies["return_to"].strip('"') == "/settings?tab=account"
        # The member must be able to pick which account to link.
        assert parse_qs(urlparse(r.headers["location"]).query)["prompt"] == ["select_account"]
    api(body)


def test_start_when_the_provider_is_already_connected_stays_in_the_app(api):
    async def body(client, session):
        ana = await sign_in(client, session)
        add_github(session, ana.id)
        await session.flush()
        r = await client.get(START)
        assert r.status_code in (302, 303)
        assert r.headers["location"].startswith(SETTINGS)
        assert "github.com" not in r.headers["location"]
        assert "error=provider" in r.headers["location"]
        assert "oauth_state" not in r.cookies
    api(body)


# Callback

def test_connect_links_the_identity_to_the_signed_in_member(api):
    async def body(client, session):
        ana = await sign_in(client, session)
        ana_id = ana.id
        before = await counts(session)
        r = await connect(client)
        assert r.status_code == 303 and r.headers["location"] == SETTINGS
        [row] = await github_accounts(session)
        assert (row.user_id, row.show_on_profile, row.username) == (ana_id, False, PROFILE["login"])
        assert await counts(session) == before  # no new member, no new session
        assert SESSION_COOKIE not in r.cookies
        assert "oauth_intent" not in client.cookies
    api(body)


def test_linking_an_identity_the_member_already_has_adds_no_second_row(api):
    async def body(client, session):
        ana = await sign_in(client, session)
        add_github(session, ana.id)
        await session.flush()
        assert await link_account(session, ana.id, AuthProvider.GITHUB, GH_ID, "x", None) is None
        assert len(await github_accounts(session)) == 1
    api(body)


def test_an_identity_owned_by_another_member_is_taken(api):
    async def body(client, session):
        bob = User(name="Bob")
        session.add(bob)
        await session.flush()
        add_github(session, bob.id)
        bob_id = bob.id
        await sign_in(client, session)
        await session.flush()
        r = await connect(client)
        assert r.headers["location"] == f"{SETTINGS}&error=taken"
        [row] = await github_accounts(session)
        assert row.user_id == bob_id
        assert "Bob" not in r.headers["location"]
    api(body)


def test_a_second_account_of_the_same_provider_is_refused_at_the_callback(api):
    async def body(client, session):
        ana = await sign_in(client, session)
        start = await client.get(START)
        state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
        add_github(session, ana.id, "other-gh")  # linked in another tab after this start
        await session.flush()
        r = await client.get(CALLBACK, params={"code": "c", "state": state})
        assert r.headers["location"] == f"{SETTINGS}&error=provider"
        assert await github_accounts(session) == []
    api(body)


def test_a_session_that_ended_meanwhile_gives_error_session(api):
    async def body(client, session):
        await sign_in(client, session)
        start = await client.get(START)
        state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
        client.cookies.delete(SESSION_COOKIE)
        r = await client.get(CALLBACK, params={"code": "c", "state": state})
        assert r.headers["location"] == f"{SETTINGS}&error=session"
        assert await github_accounts(session) == []
    api(body)


def test_a_cancelled_connect_returns_to_settings_not_login(api):
    async def body(client, session):
        await sign_in(client, session)
        await client.get(START)
        r = await client.get(CALLBACK, params={"error": "access_denied"})
        assert r.headers["location"].startswith(SETTINGS) and "/login" not in r.headers["location"]
        assert await github_accounts(session) == []
    api(body)


def test_a_provider_failure_returns_to_settings(api):
    async def body(client, session):
        await sign_in(client, session)
        FakeGitHub.profile = {"status": 500, "json": {}}
        r = await connect(client)
        assert r.headers["location"] == f"{SETTINGS}&error=github"
    api(body)


def test_connect_then_disconnect_then_connect_again(api):
    async def body(client, session):
        ana = await sign_in(client, session)
        add_github(session, ana.id, "other-gh")
        session.add(AuthAccount(user_id=ana.id, provider=AuthProvider.GOOGLE, provider_account_id="g", username="g"))
        await session.flush()
        assert (await client.delete("/api/v1/users/me/accounts/github")).status_code == 200
        assert (await connect(client)).headers["location"] == SETTINGS
        assert len(await github_accounts(session)) == 1
    api(body)



def test_a_sign_in_after_an_unfinished_connect_is_not_treated_as_a_connect(api):
    async def body(client, session):
        await sign_in(client, session)
        await client.get(START)  # starts a connect and leaves the intent cookie behind
        assert client.cookies.get("oauth_intent") == "connect"
        await client.get("/api/v1/auth/github/login")
        assert client.cookies.get("oauth_intent") is None
    api(body)


@pytest.mark.parametrize("provider", ["github", "google"])
def test_a_normal_login_also_shows_the_account_picker(api, provider):
    async def body(client, session):
        r = await client.get(f"/api/v1/auth/{provider}/login")
        assert parse_qs(urlparse(r.headers["location"]).query)["prompt"] == ["select_account"]
    api(body)
