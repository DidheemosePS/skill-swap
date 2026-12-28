from sqlmodel import delete
from app.models.availability import AvailabilitySlot
from app.models.user import User

# Weekday number (0 to 6) is the index into this list; the one copy every service uses.
DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

async def replace_availability(session, user: User, timezone: str, slots):
    """Replaces the member's weekly hours and timezone. Never commits; the caller commits once.

    The delete is a statement that runs at once, so re-adding the same (day, hour) rows is safe. Doing it per
    row through the ORM would insert before it deletes and fail on the primary key.
    """
    await session.exec(delete(AvailabilitySlot).where(AvailabilitySlot.user_id == user.id))
    session.add_all(
        AvailabilitySlot(user_id=user.id, weekday=DAYS.index(slot.day), start_hour=slot.start_hour)
        for slot in slots
    )
    user.timezone = timezone
    session.add(user)
