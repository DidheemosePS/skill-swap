from datetime import datetime, timezone
from sqlmodel import select
from app.core.security import SESSION_LENGTH
from app.models.user import AuthSession
from app.models.availability import AvailabilitySlot
from app.models.skill import Skill, SkillKind, UserSkill
from app.models.user import User
from tests.api.test_skills import sign_in

URL = "/api/v1/users/me/onboarding"


def payload(teach, learn, slots=None):
    """A valid request; each skill is {"skill_id": n} or {"custom_name": "x"}, given a proficiency here."""
    def with_level(skills):
        return [{**skill, "proficiency": "beginner"} for skill in skills]
    return {
        "teach_skills": with_level(teach),
        "learn_skills": with_level(learn),
        "availability": {"timezone": "Europe/Madrid", "slots": slots or [{"day": "mon", "start_hour": 9}, {"day": "sun", "start_hour": 18}]},
    }


async def catalog(session, count=2):
    return (await session.exec(select(Skill).where(Skill.is_custom.is_(False)).limit(count))).all()


async def saved_skills(session, user_id):
    return (await session.exec(select(UserSkill).where(UserSkill.user_id == user_id))).all()


def test_needs_a_session(api):
    async def body(client, session):
        assert (await client.post(URL, json=payload([{"skill_id": 1}], [{"skill_id": 2}]))).status_code == 401
    api(body)


def test_saves_skills_availability_timezone_and_marks_onboarded(api):
    async def body(client, session):
        user = await sign_in(client, session)
        teach, learn = await catalog(session)
        response = await client.post(URL, json=payload([{"skill_id": teach.id}], [{"skill_id": learn.id}]))
        assert response.status_code == 200
        assert response.json()["is_onboarded"] is True
        kinds = {row.skill_id: row.kind for row in await saved_skills(session, user.id)}
        assert kinds == {teach.id: SkillKind.TEACH, learn.id: SkillKind.LEARN}
        slots = (await session.exec(select(AvailabilitySlot).where(AvailabilitySlot.user_id == user.id))).all()
        assert {(s.weekday, s.start_hour) for s in slots} == {(0, 9), (6, 18)}
        saved = (await session.exec(select(User).where(User.id == user.id))).one()
        assert saved.timezone == "Europe/Madrid" and saved.is_onboarded
    api(body)


def test_a_second_call_is_409_and_saves_nothing_more(api):
    async def body(client, session):
        user = await sign_in(client, session)
        teach, learn = await catalog(session)
        assert (await client.post(URL, json=payload([{"skill_id": teach.id}], [{"skill_id": learn.id}]))).status_code == 200
        assert (await client.post(URL, json=payload([{"skill_id": learn.id}], [{"skill_id": teach.id}]))).status_code == 409
        assert len(await saved_skills(session, user.id)) == 2
    api(body)


def test_an_unknown_skill_id_is_422(api):
    async def body(client, session):
        await sign_in(client, session)
        teach, _ = await catalog(session)
        response = await client.post(URL, json=payload([{"skill_id": teach.id}], [{"skill_id": 999999}]))
        assert response.status_code == 422
    api(body)


def test_a_custom_name_matching_the_catalog_reuses_it_in_any_case(api):
    async def body(client, session):
        user = await sign_in(client, session)
        teach, learn = await catalog(session)
        before = len((await session.exec(select(Skill))).all())
        response = await client.post(URL, json=payload([{"custom_name": teach.name.upper()}], [{"skill_id": learn.id}]))
        assert response.status_code == 200
        assert len((await session.exec(select(Skill))).all()) == before
        assert {row.skill_id for row in await saved_skills(session, user.id)} == {teach.id, learn.id}
    api(body)


def test_a_new_custom_name_is_created_as_other_with_the_typed_spelling(api):
    async def body(client, session):
        user = await sign_in(client, session)
        _, learn = await catalog(session)
        response = await client.post(URL, json=payload([{"custom_name": "Kubernetes Helm Charts"}], [{"skill_id": learn.id}]))
        assert response.status_code == 200
        created = (await session.exec(select(Skill).where(Skill.name == "Kubernetes Helm Charts"))).one()
        assert (created.category, created.is_custom, created.created_by) == ("Other", True, user.id)
    api(body)


def test_another_members_custom_skill_is_reused_not_duplicated(api):
    async def body(client, session):
        other = User(name="Bo Chen")
        session.add(other)
        await session.flush()
        session.add(Skill(name="Beekeeping", category="Other", is_custom=True, created_by=other.id))
        await session.flush()
        user = await sign_in(client, session)
        _, learn = await catalog(session)
        assert (await client.post(URL, json=payload([{"custom_name": "beekeeping"}], [{"skill_id": learn.id}]))).status_code == 200
        assert len((await session.exec(select(Skill).where(Skill.name.ilike("beekeeping")))).all()) == 1
    api(body)


def test_a_custom_name_clashing_with_the_other_list_is_422(api):
    async def body(client, session):
        await sign_in(client, session)
        skill, _ = await catalog(session)
        # Different raw values, so the schema passes them, but both resolve to the same skill.
        response = await client.post(URL, json=payload([{"custom_name": skill.name.lower()}], [{"skill_id": skill.id}]))
        assert response.status_code == 422
    api(body)


def test_the_same_skill_in_both_lists_is_422(api):
    async def body(client, session):
        await sign_in(client, session)
        skill, _ = await catalog(session)
        assert (await client.post(URL, json=payload([{"skill_id": skill.id}], [{"skill_id": skill.id}]))).status_code == 422
    api(body)


def test_a_failed_request_saves_nothing(api, monkeypatch):
    async def body(client, session):
        user = await sign_in(client, session)
        # Commit the member first: the endpoint's session is closed unsaved on a failure, which
        # session.rollback() below stands in for.
        # get_current_user commits when it renews a session or records activity; make both unnecessary so any
        # commit the spy sees comes from the service.
        user.last_active_at = datetime.now(timezone.utc)
        auth = (await session.exec(select(AuthSession).where(AuthSession.user_id == user.id))).one()
        auth.expires_at = datetime.now(timezone.utc) + SESSION_LENGTH
        await session.commit()
        user_id = user.id  # read before the rollback expires the object
        skill, _ = await catalog(session)
        # The service must never commit on a failure: a commit before the repeat check would keep the new skill.
        commits = []
        real_commit = session.commit
        async def spy():
            commits.append(1)
            await real_commit()
        monkeypatch.setattr(session, "commit", spy)
        response = await client.post(URL, json=payload([{"custom_name": "Brand New Skill"}, {"custom_name": skill.name}], [{"skill_id": skill.id}]))
        assert response.status_code == 422
        assert commits == []
        await session.rollback()
        assert (await session.exec(select(Skill).where(Skill.name == "Brand New Skill"))).first() is None
        assert await saved_skills(session, user_id) == []
        assert (await session.exec(select(User).where(User.id == user_id))).one().is_onboarded is False
    api(body)
