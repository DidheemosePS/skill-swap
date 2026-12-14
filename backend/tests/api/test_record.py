import pytest
from app.models.chat import Conversation
from app.models.session import Session, SessionStatus
from app.models.skill import Skill
from app.models.swap_request import SwapRequest, SwapRequestStatus, SwapType
from app.models.user import User
from app.services.reliability import get_record
from tests.api.test_skills import sign_in

URL = "/api/v1/users/me/record"
ONE, TWO = SwapType.ONE_WAY, SwapType.TWO_WAY


async def members(client, session):
    """Ana (signed in), Bo, Cy, plus a Bo-Ana conversation, a Bo-Cy one and two skills."""
    ana = await sign_in(client, session)
    bo, cy = User(name="Bo Chen"), User(name="Cy Park")
    one, two = Skill(name="Test Record One", category="Test"), Skill(name="Test Record Two", category="Test")
    session.add_all([bo, cy, one, two])
    await session.flush()
    pair = lambda a, b: Conversation(member_a_id=min(a.id, b.id), member_b_id=max(a.id, b.id))
    ana_bo, bo_cy = pair(ana, bo), pair(bo, cy)
    session.add_all([ana_bo, bo_cy])
    await session.flush()
    return ana, bo, cy, ana_bo, bo_cy, one, two


async def add_session(session, conversation, skills, requester, recipient, swap_type, status, absent=None, late_cancel_by=None):
    """One request and its session. The requester learns from the recipient; two-way also teaches back."""
    one, two = skills
    request = SwapRequest(
        conversation_id=conversation.id, requester_id=requester.id, recipient_id=recipient.id, skill_id=one.id,
        return_skill_id=two.id if swap_type == TWO else None, swap_type=swap_type, last_proposed_by=requester.id,
        status=SwapRequestStatus.CANCELLED if late_cancel_by else SwapRequestStatus.CONFIRMED,
        is_late_cancel=late_cancel_by is not None, cancelled_by=late_cancel_by.id if late_cancel_by else None,
    )
    session.add(request)
    await session.flush()
    session.add(Session(swap_request_id=request.id, status=status, absent_user_id=absent.id if absent else None))
    await session.flush()


def numbers(record):
    return (record["sessions_taught"], record["sessions_learned"], record["no_shows"], record["late_cancels"], record["attendance_rate"])


def test_needs_a_session(api):
    async def body(client, session):
        assert (await client.get(URL)).status_code == 401
    api(body)


def test_a_new_member_gets_zeros_and_no_rate(api):
    async def body(client, session):
        await sign_in(client, session)
        response = await client.get(URL)
        assert response.status_code == 200
        assert response.json() == {"sessions_taught": 0, "sessions_learned": 0, "no_shows": 0, "late_cancels": 0, "attendance_rate": None, "is_reliable": False}
    api(body)


def test_the_plan_example_for_both_members(api):
    async def body(client, session):
        ana, bo, _, ana_bo, _, one, two = await members(client, session)
        skills = (one, two)
        # A: Ana teaches Bo, one-way, done. B: Bo teaches Ana and Ana teaches back (two-way), done.
        # C: Bo teaches Ana, one-way, Ana never came.
        await add_session(session, ana_bo, skills, bo, ana, ONE, SessionStatus.COMPLETED)
        await add_session(session, ana_bo, skills, ana, bo, TWO, SessionStatus.COMPLETED)
        await add_session(session, ana_bo, skills, ana, bo, ONE, SessionStatus.NO_SHOW_CONFIRMED, absent=ana)

        # The endpoint answers for the signed-in member (Ana): attended A and B, absent from C.
        assert numbers((await client.get(URL)).json()) == (2, 1, 1, 0, pytest.approx(2 / 3))
        # Bo learned A, did both sides of B, and was present at C.
        assert numbers(await get_record(session, bo.id)) == (1, 2, 0, 0, 1.0)
    api(body)


def test_a_mutual_no_show_counts_for_both(api):
    async def body(client, session):
        ana, bo, _, ana_bo, _, one, two = await members(client, session)
        await add_session(session, ana_bo, (one, two), ana, bo, ONE, SessionStatus.MUTUAL_NO_SHOW)
        assert numbers(await get_record(session, ana.id)) == (0, 0, 1, 0, 0.0)
        assert numbers(await get_record(session, bo.id)) == (0, 0, 1, 0, 0.0)
    api(body)


def test_a_late_cancel_counts_only_for_the_one_who_cancelled_and_lowers_the_rate(api):
    async def body(client, session):
        ana, bo, _, ana_bo, _, one, two = await members(client, session)
        skills = (one, two)
        await add_session(session, ana_bo, skills, ana, bo, ONE, SessionStatus.COMPLETED)
        await add_session(session, ana_bo, skills, ana, bo, ONE, SessionStatus.CANCELLED, late_cancel_by=ana)
        assert numbers(await get_record(session, ana.id)) == (0, 1, 0, 1, 0.5)
        # Bo did nothing wrong: one attended session and no late cancel.
        assert numbers(await get_record(session, bo.id)) == (1, 0, 0, 0, 1.0)
    api(body)


def test_sessions_that_have_not_settled_or_were_cancelled_in_time_count_for_nothing(api):
    async def body(client, session):
        ana, bo, _, ana_bo, _, one, two = await members(client, session)
        for status in (SessionStatus.CONFIRMED, SessionStatus.AWAITING_SETTLEMENT, SessionStatus.DISPUTED, SessionStatus.CANCELLED):
            await add_session(session, ana_bo, (one, two), ana, bo, ONE, status)
        assert numbers(await get_record(session, ana.id)) == (0, 0, 0, 0, None)
    api(body)


def test_other_members_sessions_are_ignored(api):
    async def body(client, session):
        ana, bo, cy, _, bo_cy, one, two = await members(client, session)
        await add_session(session, bo_cy, (one, two), bo, cy, TWO, SessionStatus.COMPLETED)
        assert numbers((await client.get(URL)).json()) == (0, 0, 0, 0, None)
        assert numbers(await get_record(session, cy.id)) == (1, 1, 0, 0, 1.0)
    api(body)
