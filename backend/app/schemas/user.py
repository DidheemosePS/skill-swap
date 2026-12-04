from typing import Optional
from pydantic import BaseModel, Field, model_validator
from app.schemas.availability import AvailabilityInput
from app.schemas.skill import SkillInput

# GET /users/me in API_INTEGRATION_MAP.md: just what the shell and route guards need.
class CurrentUser(BaseModel):
    id: int
    name: str
    avatar_url: Optional[str]
    is_onboarded: bool

class OnboardingRequest(BaseModel):
    teach_skills: list[SkillInput] = Field(min_length=1, max_length=20)
    learn_skills: list[SkillInput] = Field(min_length=1, max_length=20)
    availability: AvailabilityInput

    @model_validator(mode="after")
    def validate_no_duplicate_skills(self) -> "OnboardingRequest":
        all_skills = [*self.teach_skills, *self.learn_skills]

        seen_skill_ids: set[int] = set()
        seen_custom_names: set[str] = set()

        for skill in all_skills:
            if skill.skill_id is not None:
                if skill.skill_id in seen_skill_ids:
                    raise ValueError(
                        f"Duplicate skill_id ({skill.skill_id}) across teach_skills and learn_skills."
                    )
                seen_skill_ids.add(skill.skill_id)

            if skill.custom_name is not None:
                normalized_name = skill.custom_name.strip().casefold()
                if normalized_name in seen_custom_names:
                    raise ValueError(
                        f"Duplicate custom_name ({skill.custom_name!r}) ignoring case."
                    )
                seen_custom_names.add(normalized_name)

        return self

class WalletRead(BaseModel):
    credits: int
    escrow_credits: int
    hours_taught: int = 0
    hours_learned: int = 0

class OnboardingResponse(BaseModel):
    is_onboarded: bool
    wallet: WalletRead