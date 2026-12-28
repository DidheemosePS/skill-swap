from typing import Annotated
from pydantic import BaseModel, StringConstraints, model_validator
from app.models.skill import ProficiencyLevel
from app.models.user import AuthProvider
from app.schemas.availability import AvailabilityInput, SlotInput
from app.schemas.skill import SkillRead
from app.schemas.user import SkillSelection


class UserSkillRead(BaseModel):
    skill: SkillRead
    proficiency: ProficiencyLevel

class ConnectedAccountRead(BaseModel):
    provider: AuthProvider
    username: str
    url: str | None
    show_on_profile: bool

class AvailabilityRead(BaseModel):
    timezone: str
    slots: list[SlotInput]

class SettingsRead(BaseModel):
    name: str
    headline: str
    bio: str
    teach_skills: list[UserSkillRead]
    learn_skills: list[UserSkillRead]
    availability: AvailabilityRead
    connected_accounts: list[ConnectedAccountRead]

class AccountVisibility(BaseModel):
    provider: AuthProvider
    show_on_profile: bool

class SettingsUpdate(SkillSelection):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)] 
    headline: Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)] = ""
    bio: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""
    connected_accounts: list[AccountVisibility] = []
    availability: AvailabilityInput

    @model_validator(mode="after")
    def no_repeated_provider(self) -> "SettingsUpdate":
        providers = [a.provider for a in self.connected_accounts]
        if len(set(providers)) != len(providers):
            raise ValueError("A provider can appear only once in connected_accounts")
        return self