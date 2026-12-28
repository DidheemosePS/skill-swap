from fastapi import HTTPException
from sqlmodel import update
from app.models.user import User
from app.services.availability import replace_availability
from app.services.skills import replace_skills, resolve_skills

async def complete_onboarding(session, user, body):
    """Save the member's first skills and weekly hours and mark them onboarded. Commits once.

    Raises 409 if already onboarded, 422 on invalid skills. Everything rolls back on a failure.
    """
    if user.is_onboarded:
        raise HTTPException(409, "User already completed onboarding")

    # Claim the onboarding atomically: the row is locked until commit, so a second simultaneous request waits,
    # then matches zero rows and gets 409 instead of failing on the user_skills primary key. A later 422
    # rolls this back with everything else, because nothing is committed until the end.
    claimed = await session.exec(
        update(User).where(User.id == user.id, User.is_onboarded.is_(False)).values(is_onboarded=True)
    )
    if claimed.rowcount == 0:
        raise HTTPException(409, "User already completed onboarding")

    entries = await resolve_skills(session, user, body.teach_skills, body.learn_skills)

    await replace_skills(session, user.id, entries)
    await replace_availability(session, user, body.availability.timezone, body.availability.slots)
    user.is_onboarded = True
    session.add(user)

    await session.commit()
    return user