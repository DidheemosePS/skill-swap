from pydantic import BaseModel


class RecordRead(BaseModel):
    sessions_taught: int
    sessions_learned: int
    no_shows: int
    late_cancels: int
    attendance_rate: float | None
    is_reliable: bool
