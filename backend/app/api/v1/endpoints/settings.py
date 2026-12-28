from fastapi import APIRouter
from app.api.v1.deps import CurrentUserDep, LockedUserDep
from app.core.engine import SessionDep
from app.schemas.settings import SettingsRead, SettingsUpdate
from app.services.settings import get_settings, save_settings

settings = APIRouter(prefix="/users/me/settings", tags=["settings"])

@settings.get("", response_model=SettingsRead)
async def read_settings(session: SessionDep, current_user: CurrentUserDep):
    """Return everything the settings page edits: profile, skills, weekly hours and connected accounts.

    Requires a session; 401 otherwise. 422 if the member hasn't finished onboarding.
    """
    return await get_settings(session, current_user)

@settings.put("", response_model=SettingsRead)
async def update_settings(session: SessionDep, current_user: LockedUserDep, body: SettingsUpdate):
    """Save every settings section in one transaction and return the saved settings.

    Requires a session; 401 otherwise. 422 on invalid input, an unconnected provider or a member who
    hasn't onboarded; 409 if a custom-skill creation race needs a retry.
    """
    return await save_settings(session, current_user, body)
