import pytest
from sqlmodel import select
from app.models.availability import AvailabilitySlot
from app.models.skill import ProficiencyLevel, Skill, SkillKind, UserSkill
from app.models.user import AuthAccount, AuthProvider, User
from tests.api.test_skills import sign_in

URL = "/api/v1/users/me/settings"


async def onboarded_member(client, session):
    """Ana, signed in and onboarded, with two teach skills, one learn skill, three slots and two accounts."""
    ana = await sign_in(client, session)
    ana.is_onboarded, ana.headline, ana.bio, ana.timezone = True, None, None, "Africa/Lagos"
    zed, abe, cam = (Skill(name=f"Test Settings {n}", category="Test") for n in ("Zed", "Abe", "Cam"))
    session.add_all([zed, abe, cam])
    await session.flush()
    session.add_all([
        UserSkill(user_id=ana.id, skill_id=zed.id, kind=SkillKind.TEACH, proficiency=ProficiencyLevel.EXPERT),
        UserSkill(user_id=ana.id, skill_id=abe.id, kind=SkillKind.TEACH, proficiency=ProficiencyLevel.BEGINNER),
        UserSkill(user_id=ana.id, skill_id=cam.id, kind=SkillKind.LEARN, proficiency=ProficiencyLevel.INTERMEDIATE),
        # Inserted out of order on purpose: the response must sort by day, then hour.
        AvailabilitySlot(user_id=ana.id, weekday=2, start_hour=9),
        AvailabilitySlot(user_id=ana.id, weekday=0, start_hour=18),
        AvailabilitySlot(user_id=ana.id, weekday=0, start_hour=10),
        AuthAccount(user_id=ana.id, provider=AuthProvider.GITHUB, provider_account_id="gh-1", username="ana-gh",
                    url="https://github.com/ana-gh", show_on_profile=True),
        AuthAccount(user_id=ana.id, provider=AuthProvider.GOOGLE, provider_account_id="g-1", username="ana@example.com"),
    ])
    await session.flush()
    return ana


def test_needs_a_session(api):
    async def body(client, session):
        assert (await client.get(URL)).status_code == 401
    api(body)


def test_a_member_who_has_not_onboarded_gets_422(api):
    async def body(client, session):
        await sign_in(client, session)
        assert (await client.get(URL)).status_code == 422
    api(body)


def test_returns_the_settings_in_the_documented_shape(api):
    async def body(client, session):
        await onboarded_member(client, session)
        response = await client.get(URL)
        assert response.status_code == 200
        data = response.json()
        assert list(data) == ["name", "headline", "bio", "teach_skills", "learn_skills", "availability", "connected_accounts"]
        assert data["name"] == "Ana Lima"
        # Null in the database comes back as "", never null.
        assert (data["headline"], data["bio"]) == ("", "")
        # Skills sorted by name, split by kind, with the full skill object.
        assert [s["skill"]["name"] for s in data["teach_skills"]] == ["Test Settings Abe", "Test Settings Zed"]
        assert data["teach_skills"][1]["proficiency"] == "expert"
        assert set(data["teach_skills"][0]["skill"]) == {"id", "name", "category"}
        assert [s["skill"]["name"] for s in data["learn_skills"]] == ["Test Settings Cam"]
        assert data["learn_skills"][0]["proficiency"] == "intermediate"
        # Slots sorted by day then hour; the timezone comes from the user row.
        assert data["availability"] == {"timezone": "Africa/Lagos", "slots": [
            {"day": "mon", "start_hour": 10}, {"day": "mon", "start_hour": 18}, {"day": "wed", "start_hour": 9}]}
        # Postgres sorts an enum column by declaration order (google, then github), not alphabetically.
        assert data["connected_accounts"] == [
            {"provider": "google", "username": "ana@example.com", "url": None, "show_on_profile": False},
            {"provider": "github", "username": "ana-gh", "url": "https://github.com/ana-gh", "show_on_profile": True},
        ]
    api(body)


def test_only_the_members_own_data_is_returned(api):
    async def body(client, session):
        await onboarded_member(client, session)
        bo = User(name="Bo Chen", is_onboarded=True)
        session.add(bo)
        await session.flush()
        other = Skill(name="Test Settings Other", category="Test")
        session.add(other)
        await session.flush()
        session.add_all([
            UserSkill(user_id=bo.id, skill_id=other.id, kind=SkillKind.TEACH, proficiency=ProficiencyLevel.EXPERT),
            AvailabilitySlot(user_id=bo.id, weekday=6, start_hour=5),
            AuthAccount(user_id=bo.id, provider=AuthProvider.GITHUB, provider_account_id="gh-bo", username="bo-gh"),
        ])
        await session.flush()
        data = (await client.get(URL)).json()
        assert "Test Settings Other" not in [s["skill"]["name"] for s in data["teach_skills"]]
        assert {"day": "sun", "start_hour": 5} not in data["availability"]["slots"]
        assert [a["username"] for a in data["connected_accounts"]] == ["ana@example.com", "ana-gh"]
    api(body)


# ---- PUT /users/me/settings: validation only (nothing is written yet) ----


async def put_body(session, **changes):
    """A valid PUT body for Ana: two fresh catalog skills, one slot, and her GitHub account's visibility."""
    teach, learn = Skill(name="Test Put Teach", category="Test"), Skill(name="Test Put Learn", category="Test")
    session.add_all([teach, learn])
    await session.flush()
    body = {
        "name": "Ana Lima", "headline": "", "bio": "",
        "teach_skills": [{"skill_id": teach.id, "proficiency": "expert"}],
        "learn_skills": [{"skill_id": learn.id, "proficiency": "beginner"}],
        "availability": {"timezone": "Africa/Lagos", "slots": [{"day": "mon", "start_hour": 9}]},
        "connected_accounts": [{"provider": "github", "show_on_profile": False}],
    }
    return {**body, **changes}


def assert_422_on(response, field):
    """A 422 in the Pydantic shape whose first error points at `field`."""
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert isinstance(detail, list) and detail[0]["loc"][:2] == ["body", field]


def test_put_needs_a_session(api):
    async def body(client, session):
        assert (await client.put(URL, json={})).status_code == 401
    api(body)


def test_put_by_a_member_who_has_not_onboarded_is_422_on_onboarding(api):
    async def body(client, session):
        await sign_in(client, session)
        response = await client.put(URL, json=await put_body(session))
        assert_422_on(response, "onboarding")
    api(body)


def test_put_accepts_a_valid_body(api):
    async def body(client, session):
        await onboarded_member(client, session)
        assert (await client.put(URL, json=await put_body(session))).status_code == 200
    api(body)


def test_put_accepts_an_omitted_provider_and_an_empty_account_list(api):
    async def body(client, session):
        await onboarded_member(client, session)
        response = await client.put(URL, json=await put_body(session, connected_accounts=[]))
        assert response.status_code == 200
    api(body)


def test_put_with_a_provider_the_member_has_not_connected_is_422(api):
    async def body(client, session):
        ana = await onboarded_member(client, session)
        github = (await session.exec(select(AuthAccount).where(AuthAccount.user_id == ana.id, AuthAccount.provider == AuthProvider.GITHUB))).one()
        await session.delete(github)
        await session.flush()
        response = await client.put(URL, json=await put_body(session))
        assert_422_on(response, "connected_accounts")
        assert "github" in response.json()["detail"][0]["msg"]
    api(body)


def test_a_rejected_provider_creates_no_custom_skill(api):
    async def body(client, session):
        ana = await onboarded_member(client, session)
        github = (await session.exec(select(AuthAccount).where(AuthAccount.user_id == ana.id, AuthAccount.provider == AuthProvider.GITHUB))).one()
        await session.delete(github)
        await session.flush()
        payload = await put_body(session, teach_skills=[{"custom_name": "Test Put Brand New", "proficiency": "expert"}])
        assert (await client.put(URL, json=payload)).status_code == 422
        # The provider check runs before skills are resolved, so nothing was created.
        assert (await session.exec(select(Skill).where(Skill.name == "Test Put Brand New"))).first() is None
    api(body)


def test_put_with_an_unknown_skill_id_is_422_on_that_list(api):
    async def body(client, session):
        await onboarded_member(client, session)
        payload = await put_body(session, learn_skills=[{"skill_id": 2_000_000_000, "proficiency": "beginner"}])
        assert_422_on(await client.put(URL, json=payload), "learn_skills")
    api(body)


def test_put_with_a_custom_name_matching_a_skill_in_the_other_list_is_422(api):
    async def body(client, session):
        await onboarded_member(client, session)
        payload = await put_body(session)
        # "TEST PUT TEACH" resolves to the catalog skill already in the teach list.
        payload["learn_skills"] = [{"custom_name": "TEST PUT TEACH", "proficiency": "beginner"}]
        assert_422_on(await client.put(URL, json=payload), "learn_skills")
    api(body)


@pytest.mark.parametrize("field,value", [
    ("name", "x" * 61),
    ("name", "   "),
    ("bio", "x" * 501),
    ("headline", "x" * 81),
    ("teach_skills", []),
    ("learn_skills", []),
    ("availability", {"timezone": "Not/AZone", "slots": [{"day": "mon", "start_hour": 9}]}),
    ("availability", {"timezone": "UTC", "slots": []}),
    ("connected_accounts", [{"provider": "github", "show_on_profile": True}, {"provider": "github", "show_on_profile": False}]),
])
def test_put_schema_rules_are_422(api, field, value):
    async def body(client, session):
        await onboarded_member(client, session)
        assert (await client.put(URL, json=await put_body(session, **{field: value}))).status_code == 422
    api(body)


# ---- PUT /users/me/settings: the write ----

def test_put_saves_everything_and_returns_what_a_get_returns(api):
    async def body(client, session):
        await onboarded_member(client, session)
        payload = await put_body(
            session, name="  Ana L  ", headline="Builder", bio="Hello",
            availability={"timezone": "Europe/London", "slots": [{"day": "fri", "start_hour": 20}, {"day": "tue", "start_hour": 7}]},
            connected_accounts=[{"provider": "github", "show_on_profile": False}],
        )
        response = await client.put(URL, json=payload)
        assert response.status_code == 200
        data = response.json()
        assert (data["name"], data["headline"], data["bio"]) == ("Ana L", "Builder", "Hello")
        assert [s["skill"]["name"] for s in data["teach_skills"]] == ["Test Put Teach"]
        assert [s["skill"]["name"] for s in data["learn_skills"]] == ["Test Put Learn"]
        assert data["availability"] == {"timezone": "Europe/London", "slots": [
            {"day": "tue", "start_hour": 7}, {"day": "fri", "start_hour": 20}]}
        assert next(a for a in data["connected_accounts"] if a["provider"] == "github")["show_on_profile"] is False
        # The response is exactly what the next GET returns.
        assert (await client.get(URL)).json() == data
    api(body)


def test_put_replaces_the_old_skills_and_hours_instead_of_adding(api):
    async def body(client, session):
        ana = await onboarded_member(client, session)
        await client.put(URL, json=await put_body(session))
        rows = (await session.exec(select(UserSkill).where(UserSkill.user_id == ana.id))).all()
        slots = (await session.exec(select(AvailabilitySlot).where(AvailabilitySlot.user_id == ana.id))).all()
        assert len(rows) == 2 and len(slots) == 1
    api(body)


def test_saving_the_same_skills_twice_works(api):
    async def body(client, session):
        await onboarded_member(client, session)
        payload = await put_body(session)
        assert (await client.put(URL, json=payload)).status_code == 200
        assert (await client.put(URL, json=payload)).status_code == 200
    api(body)


def test_put_applies_show_on_profile_and_leaves_an_omitted_provider_alone(api):
    async def body(client, session):
        await onboarded_member(client, session)   # github: shown, google: hidden
        payload = await put_body(session, connected_accounts=[{"provider": "google", "show_on_profile": True}])
        accounts = {a["provider"]: a["show_on_profile"] for a in (await client.put(URL, json=payload)).json()["connected_accounts"]}
        assert accounts == {"google": True, "github": True}
    api(body)


def test_put_creates_a_custom_skill_and_a_second_save_reuses_it(api):
    async def body(client, session):
        await onboarded_member(client, session)
        payload = await put_body(session, teach_skills=[{"custom_name": "Test Put Knitting", "proficiency": "expert"}])
        assert (await client.put(URL, json=payload)).status_code == 200
        payload["teach_skills"] = [{"custom_name": "test put KNITTING", "proficiency": "beginner"}]
        assert (await client.put(URL, json=payload)).status_code == 200
        made = (await session.exec(select(Skill).where(Skill.name == "Test Put Knitting"))).all()
        assert len(made) == 1 and made[0].is_custom
    api(body)


def test_a_rejected_put_changes_nothing(api):
    async def body(client, session):
        ana = await onboarded_member(client, session)
        payload = await put_body(session, name="Changed", learn_skills=[{"skill_id": 2_000_000_000, "proficiency": "beginner"}])
        assert (await client.put(URL, json=payload)).status_code == 422
        # Validation runs before anything is set, so even this shared session still has the old name.
        assert ana.name == "Ana Lima"
        assert [s["skill"]["name"] for s in (await client.get(URL)).json()["learn_skills"]] == ["Test Settings Cam"]
    api(body)


def test_put_leaves_other_members_untouched(api):
    async def body(client, session):
        await onboarded_member(client, session)
        bo = User(name="Bo Chen", is_onboarded=True)
        session.add(bo)
        await session.flush()
        session.add(AvailabilitySlot(user_id=bo.id, weekday=6, start_hour=5))
        await session.flush()
        await client.put(URL, json=await put_body(session))
        assert len((await session.exec(select(AvailabilitySlot).where(AvailabilitySlot.user_id == bo.id))).all()) == 1
    api(body)
