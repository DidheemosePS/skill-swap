from fastapi import APIRouter
from app.schemas.user import CurrentUser, OnboardingRequest
from app.api.v1.deps import CurrentUserDep
from app.core.engine import SessionDep
from app.services.user import complete_onboarding
from app.schemas.record import RecordRead
from app.services.reliability import get_record

users = APIRouter(tags=["users"])

@users.get("/users/me", response_model=CurrentUser)
async def read_users_me(current_user: CurrentUserDep):
    """Return the signed-in member, for the app shell and the onboarding route guard.

    Requires a session; 401 otherwise.
    """
    return current_user

@users.post("/users/me/onboarding", response_model=CurrentUser)
async def onboard(body: OnboardingRequest, current_user: CurrentUserDep, session: SessionDep):
    """Save the member's skills and weekly hours and mark them onboarded.

    Requires a session; 401 otherwise. 409 if already onboarded, 422 on invalid skills or hours.
    """
    return await complete_onboarding(session, current_user, body)

@users.get("/users/me/record", response_model=RecordRead)
async def record(current_user: CurrentUserDep, session: SessionDep):
    """Return the member's credibility counts (sessions taught, learned, no-shows, attendance).

    Requires a session; 401 otherwise.
    """
    return await get_record(session, current_user.id)