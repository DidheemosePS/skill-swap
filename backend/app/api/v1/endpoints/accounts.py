from typing import Literal
from fastapi import APIRouter
from app.api.v1.deps import LockedUserDep
from app.core.engine import SessionDep
from app.schemas.settings import ConnectedAccountRead
from app.services.accounts import disconnect_account

accounts = APIRouter(prefix="/users/me/accounts", tags=["accounts"])

@accounts.delete("/{provider}", response_model=list[ConnectedAccountRead])
async def disconnect_account_route(current_user: LockedUserDep, session: SessionDep, provider: Literal["google", "github"]):
    """Disconnect a sign-in provider from the member and return the remaining accounts.

    Requires a session; 401 otherwise. 409 if it is the last account; 422 for an unknown provider.
    A provider that isn't connected returns 200 with the list unchanged.
    """
    return await disconnect_account(current_user, session, provider)
