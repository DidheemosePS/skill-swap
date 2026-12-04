import re
from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.skill import ProficiencyLevel

class SkillRead(BaseModel):
    id:int
    name: str
    category: str

class SkillInput(BaseModel):
    skill_id: int | None = Field(default=None, gt=0)
    custom_name: str | None = Field(default=None, max_length=50)
    proficiency: ProficiencyLevel

    @field_validator("custom_name", mode="before")
    @classmethod
    def normalize_and_validate_custom_name_field(cls, value: object):
        if value is None:
            return None
        if not isinstance(value, str):
            return value

        trimmed = value.strip()
        if not trimmed:
            raise ValueError("custom_name cannot be blank or whitespace only.")
        if not re.search(r"[A-Za-z0-9]", trimmed):
            raise ValueError("custom_name must contain at least one letter or digit.")

        return trimmed

    @model_validator(mode="after")
    def validate_exactly_one_skill_source(self):
        has_skill_id = self.skill_id is not None
        has_custom_name = self.custom_name is not None

        if has_skill_id == has_custom_name:
            raise ValueError(
                "Provide exactly one of skill_id or custom_name (not neither and not both)."
            )

        return self