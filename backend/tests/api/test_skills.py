import secrets
from datetime import datetime, timedelta, timezone
from sqlmodel import select
from app.core.security import SESSION_COOKIE, hash_session_token
from app.models.skill import Skill
from app.models.user import AuthSession, User


async def sign_in(client, session):
    """A member with a live session, its cookie set on the client."""
    user = User(name="Ana Lima")
    session.add(user)
    await session.flush()
    token = secrets.token_urlsafe(32)
    session.add(AuthSession(token_hash=hash_session_token(token), user_id=user.id,
                            expires_at=datetime.now(timezone.utc) + timedelta(days=1)))
    await session.flush()
    client.cookies.set(SESSION_COOKIE, token)
    return user


def test_needs_a_session(api):
    async def body(client, session):
        assert (await client.get("/api/v1/skills")).status_code == 401
    api(body)


def test_returns_the_catalog_sorted_by_category_then_name(api):
    async def body(client, session):
        await sign_in(client, session)
        response = await client.get("/api/v1/skills")
        assert response.status_code == 200
        skills = response.json()
        catalog = (await session.exec(select(Skill).where(Skill.is_custom.is_(False)))).all()
        assert len(skills) == len(catalog) > 0
        assert [(s["category"], s["name"]) for s in skills] == sorted((s.category, s.name) for s in catalog)
    api(body)


def test_custom_skills_are_never_suggested(api):
    async def body(client, session):
        user = await sign_in(client, session)
        session.add(Skill(name="Kubernetes Helm Charts", category="Other", is_custom=True, created_by=user.id))
        await session.flush()
        names = [s["name"] for s in (await client.get("/api/v1/skills")).json()]
        assert "Kubernetes Helm Charts" not in names
    api(body)


def test_sends_only_id_name_and_category(api):
    async def body(client, session):
        await sign_in(client, session)
        first = (await client.get("/api/v1/skills")).json()[0]
        assert set(first) == {"id", "name", "category"}
        assert isinstance(first["id"], int)
    api(body)
