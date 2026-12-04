from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, Field, field_validator, model_validator


class SlotInput(BaseModel):
    day: Literal["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
    start_hour: int = Field(ge=0, le=23)

class AvailabilityInput(BaseModel):
    timezone: str = Field(min_length=1, max_length=100, examples=["Africa/Lagos"])
    slots: list[SlotInput] = Field(min_length=1, max_length=168)

    @field_validator("timezone", mode="after")
    @classmethod
    def validate_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError(f"Invalid timezone: {value!r}") from exc
        return value

    @model_validator(mode="after")
    def validate_no_duplicate_slots(self) -> "AvailabilityInput":
        unique_pairs = {(slot.day, slot.start_hour) for slot in self.slots}
        if len(unique_pairs) != len(self.slots):
            raise ValueError("Duplicate availability slots are not allowed.")
        return self