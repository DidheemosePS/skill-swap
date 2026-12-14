from fastapi import APIRouter
from app.schemas.user import CurrentUser, OnboardingRequest
from app.api.v1.deps import CurrentUserDep
from app.core.engine import SessionDep
from app.services.user import complete_onboarding
from app.schemas.record import RecordRead
from app.services.reliability import get_record

users = APIRouter(tags=["users"])

# The signed-in member, for the app shell and the route guards (onboarding or not).
# CurrentUserDep answers 401 itself when there's no valid session, so this only runs for a signed-in member.
@users.get("/users/me", response_model=CurrentUser)
async def read_users_me(
    current_user: CurrentUserDep
):
    return current_user

@users.post("/users/me/onboarding", response_model=CurrentUser)
async def onboard(body: OnboardingRequest, current_user: CurrentUserDep, session: SessionDep):
    return await complete_onboarding(session, current_user, body)

@users.get("/users/me/record", response_model=RecordRead)
async def record(current_user: CurrentUserDep, session: SessionDep):
    return await get_record(session, current_user.id)