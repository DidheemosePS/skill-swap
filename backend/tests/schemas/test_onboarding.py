# The request models alone: every rule here becomes a 422 before the endpoint runs.
import pytest
from pydantic import ValidationError
from app.models.skill import ProficiencyLevel
from app.schemas.availability import AvailabilityInput, SlotInput
from app.schemas.skill import SkillInput
from app.schemas.user import OnboardingRequest

SLOT = {"day": "mon", "start_hour": 18}


def body(**changes):
    request = {
        "teach_skills": [{"skill_id": 1, "proficiency": "expert"}],
        "learn_skills": [{"custom_name": "Knitting", "proficiency": "beginner"}],
        "availability": {"timezone": "Africa/Lagos", "slots": [SLOT]},
    }
    return request | changes


def test_a_valid_request_passes_and_is_cleaned():
    request = OnboardingRequest.model_validate(body(learn_skills=[{"custom_name": "  Knitting  ", "proficiency": "beginner"}]))
    assert request.learn_skills[0].custom_name == "Knitting"
    assert request.teach_skills[0].proficiency is ProficiencyLevel.EXPERT


# SkillInput

@pytest.mark.parametrize("name", ["Python", "C++", "x" * 50])
def test_custom_name_accepts(name):
    assert SkillInput(custom_name=name, proficiency="beginner").custom_name == name


# English only for now: names need at least one ASCII letter or digit.
@pytest.mark.parametrize("name", ["", "   ", "!!!", "日本語", "x" * 51])
def test_custom_name_refuses(name):
    with pytest.raises(ValidationError):
        SkillInput(custom_name=name, proficiency="beginner")


def test_custom_name_limit_counts_after_trimming():
    assert SkillInput(custom_name=" " + "x" * 50 + " ", proficiency="beginner").custom_name == "x" * 50


@pytest.mark.parametrize("skill", [
    {"proficiency": "beginner"},
    {"skill_id": 1, "custom_name": "Python", "proficiency": "beginner"},
    {"skill_id": 0, "proficiency": "beginner"},
    {"skill_id": 1, "proficiency": "master"},
    {"skill_id": 1},
])
def test_skill_refuses(skill):
    with pytest.raises(ValidationError):
        SkillInput.model_validate(skill)


# Slots and availability

@pytest.mark.parametrize("slot", [
    {"day": "monday", "start_hour": 18},
    {"day": "mon", "start_hour": 24},
    {"day": "mon", "start_hour": -1},
    {"day": "mon"},
])
def test_slot_refuses(slot):
    with pytest.raises(ValidationError):
        SlotInput.model_validate(slot)


@pytest.mark.parametrize("timezone", ["Mars/Base", "America", "../etc", ""])
def test_availability_refuses_unknown_timezones(timezone):
    with pytest.raises(ValidationError):
        AvailabilityInput(timezone=timezone, slots=[SLOT])


def test_availability_needs_a_slot():
    with pytest.raises(ValidationError):
        AvailabilityInput(timezone="UTC", slots=[])


def test_availability_refuses_a_repeated_slot():
    with pytest.raises(ValidationError):
        AvailabilityInput(timezone="UTC", slots=[SLOT, dict(SLOT)])


def test_availability_allows_every_hour_of_the_week_and_no_more():
    week = [{"day": d, "start_hour": h} for d in ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] for h in range(24)]
    assert len(AvailabilityInput(timezone="UTC", slots=week).slots) == 168
    with pytest.raises(ValidationError):
        AvailabilityInput(timezone="UTC", slots=week + [SLOT])


# The whole request

@pytest.mark.parametrize("changes", [
    {"teach_skills": []},
    {"learn_skills": []},
    {"teach_skills": [{"custom_name": f"Skill {i}", "proficiency": "beginner"} for i in range(21)]},
    {"availability": {"timezone": "UTC", "slots": []}},
])
def test_request_refuses_missing_or_too_many(changes):
    with pytest.raises(ValidationError):
        OnboardingRequest.model_validate(body(**changes))


@pytest.mark.parametrize("changes", [
    # The same catalog skill in both lists.
    {"learn_skills": [{"skill_id": 1, "proficiency": "beginner"}]},
    # The same catalog skill twice in one list.
    {"teach_skills": [{"skill_id": 1, "proficiency": "expert"}, {"skill_id": 1, "proficiency": "beginner"}]},
    # The same typed name in both lists, different case.
    {"teach_skills": [{"custom_name": "KNITTING", "proficiency": "expert"}]},
])
def test_request_refuses_a_repeated_skill(changes):
    with pytest.raises(ValidationError):
        OnboardingRequest.model_validate(body(**changes))
