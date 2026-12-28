from sqlmodel import select
from app.models.user import AuthAccount, AuthProvider, User
from tests.api.test_settings import onboarded_member
from tests.api.test_skills import sign_in

URL = "/api/v1/users/me/accounts"


async def providers_of(session, user_id):
    rows = (await session.exec(select(AuthAccount).where(AuthAccount.user_id == user_id))).all()
    return sorted(r.provider.value for r in rows)


def test_needs_a_session(api):
    async def body(client, session):
        assert (await client.delete(f"{URL}/github")).status_code == 401
    api(body)


def test_unknown_provider_gets_422(api):
    async def body(client, session):
        await onboarded_member(client, session)
        assert (await client.delete(f"{URL}/facebook")).status_code == 422
    api(body)


def test_disconnect_removes_the_account_and_returns_the_rest(api):
    async def body(client, session):
        ana = await onboarded_member(client, session)
        ana_id = ana.id
        response = await client.delete(f"{URL}/github")
        assert response.status_code == 200
        assert response.json() == [{"provider": "google", "username": "ana@example.com", "url": None, "show_on_profile": False}]
        assert await providers_of(session, ana_id) == ["google"]
    api(body)


def test_delete_response_matches_settings_afterwards(api):
    async def body(client, session):
        await onboarded_member(client, session)
        deleted = (await client.delete(f"{URL}/google")).json()
        assert (await client.get("/api/v1/users/me/settings")).json()["connected_accounts"] == deleted
    api(body)


def test_the_only_account_cannot_be_disconnected(api):
    async def body(client, session):
        ana = await onboarded_member(client, session)
        ana_id = ana.id
        assert (await client.delete(f"{URL}/github")).status_code == 200
        response = await client.delete(f"{URL}/google")
        assert response.status_code == 409
        assert isinstance(response.json()["detail"], str)
        assert await providers_of(session, ana_id) == ["google"]
    api(body)


def test_a_provider_that_is_not_connected_returns_the_list_unchanged(api):
    async def body(client, session):
        ana = await sign_in(client, session)
        ana_id = ana.id
        session.add(AuthAccount(user_id=ana_id, provider=AuthProvider.GITHUB, provider_account_id="gh-1", username="ana-gh"))
        await session.flush()
        response = await client.delete(f"{URL}/google")
        assert response.status_code == 200
        assert [a["provider"] for a in response.json()] == ["github"]
        assert await providers_of(session, ana_id) == ["github"]
    api(body)


def test_another_members_account_is_untouched(api):
    async def body(client, session):
        bob = User(name="Bob")
        session.add(bob)
        await session.flush()
        bob_id = bob.id
        session.add_all([
            AuthAccount(user_id=bob_id, provider=AuthProvider.GITHUB, provider_account_id="gh-bob", username="bob"),
            AuthAccount(user_id=bob_id, provider=AuthProvider.GOOGLE, provider_account_id="g-bob", username="bob@example.com"),
        ])
        await onboarded_member(client, session)
        assert (await client.delete(f"{URL}/github")).status_code == 200
        assert await providers_of(session, bob_id) == ["github", "google"]
    api(body)


def test_the_disconnected_identity_is_free_to_use_again(api):
    async def body(client, session):
        await onboarded_member(client, session)
        await client.delete(f"{URL}/github")
        taken = (await session.exec(select(AuthAccount).where(
            AuthAccount.provider == AuthProvider.GITHUB, AuthAccount.provider_account_id == "gh-1"))).all()
        assert taken == []
    api(body)


def test_session_of_finds_a_live_session_and_rejects_the_rest(api):
    from app.api.v1.deps import session_of
    from app.core.security import SESSION_COOKIE

    async def body(client, session):
        ana = await sign_in(client, session)
        token = client.cookies.get(SESSION_COOKIE)
        found = await session_of(session, token)
        assert found is not None and found[1].id == ana.id
        assert await session_of(session, None) is None
        assert await session_of(session, "not-a-token") is None
    api(body)
