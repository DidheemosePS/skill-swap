import asyncio
import secrets
import pytest
from fastapi import HTTPException
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import create_async_engine
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from app.models.availability import AvailabilitySlot
from app.models.skill import Skill, UserSkill
from app.models.user import User
from app.schemas.user import OnboardingRequest
from app.services.user import complete_onboarding
from tests.api.test_onboarding import payload
from tests.conftest import TEST_DATABASE_URL

# These tests need two real connections, so they commit to the test database instead of rolling back,
# and clean up after themselves. Never point TEST_DATABASE_URL at the dev database.
pytestmark = pytest.mark.skipif(not TEST_DATABASE_URL, reason="TEST_DATABASE_URL is not set")


def run_with_two_sessions(body):
    """Runs body(engine, make_session) and deletes every member and custom skill the test made, even on failure."""
    async def wrapper():
        engine = create_async_engine(TEST_DATABASE_URL)
        made = {"users": [], "skills": []}
        make_session = lambda: AsyncSession(engine, expire_on_commit=False)
        try:
            await body(make_session, made)
        finally:
            async with make_session() as cleanup:
                if made["users"]:
                    await cleanup.exec(delete(UserSkill).where(UserSkill.user_id.in_(made["users"])))
                    await cleanup.exec(delete(AvailabilitySlot).where(AvailabilitySlot.user_id.in_(made["users"])))
                if made["skills"]:
                    await cleanup.exec(delete(Skill).where(Skill.name.in_(made["skills"])))
                if made["users"]:
                    await cleanup.exec(delete(User).where(User.id.in_(made["users"])))
                await cleanup.commit()
        await engine.dispose()
    asyncio.run(wrapper())


async def new_member(make_session, made):
    async with make_session() as session:
        user = User(name="Race Member")
        session.add(user)
        await session.commit()
        made["users"].append(user.id)
        return user.id


async def onboard(make_session, user_id, request, barrier):
    """One request: its own session, its own copy of the member, the way the endpoint runs."""
    async with make_session() as session:
        user = (await session.exec(select(User).where(User.id == user_id))).one()
        # Both requests have loaded the member (not yet onboarded) before either starts writing. Without this the
        # first often finishes before the second begins and the test never overlaps.
        await barrier.wait()
        return await complete_onboarding(session, user, request)


def test_two_simultaneous_requests_for_one_member_give_one_success_and_one_409():
    async def body(make_session, made):
        user_id = await new_member(make_session, made)
        async with make_session() as session:
            teach, learn = (await session.exec(select(Skill).where(Skill.is_custom.is_(False)).limit(2))).all()
        request = OnboardingRequest(**payload([{"skill_id": teach.id}], [{"skill_id": learn.id}]))

        barrier = asyncio.Barrier(2)
        results = await asyncio.gather(onboard(make_session, user_id, request, barrier), onboard(make_session, user_id, request, barrier), return_exceptions=True)

        failures = [r for r in results if isinstance(r, HTTPException)]
        assert len(failures) == 1 and failures[0].status_code == 409
        assert sum(isinstance(r, User) for r in results) == 1
        async with make_session() as session:
            assert len((await session.exec(select(UserSkill).where(UserSkill.user_id == user_id))).all()) == 2
    run_with_two_sessions(body)


def test_two_members_creating_the_same_new_skill_at_once_both_succeed_with_one_skill():
    async def body(make_session, made):
        name = f"Race Skill {secrets.token_hex(4)}"
        made["skills"].append(name)
        first, second = await new_member(make_session, made), await new_member(make_session, made)
        async with make_session() as session:
            learn = (await session.exec(select(Skill).where(Skill.is_custom.is_(False)).limit(1))).one()
        request = OnboardingRequest(**payload([{"custom_name": name}], [{"skill_id": learn.id}]))

        barrier = asyncio.Barrier(2)
        results = await asyncio.gather(onboard(make_session, first, request, barrier), onboard(make_session, second, request, barrier))

        assert all(isinstance(r, User) and r.is_onboarded for r in results)
        async with make_session() as session:
            created = (await session.exec(select(Skill).where(Skill.name == name))).all()
            assert len(created) == 1
            for user_id in (first, second):
                rows = (await session.exec(select(UserSkill).where(UserSkill.user_id == user_id))).all()
                assert created[0].id in {row.skill_id for row in rows}
    run_with_two_sessions(body)
