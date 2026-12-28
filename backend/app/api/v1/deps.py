from datetime import datetime, timedelta, timezone
from typing import Annotated
from fastapi import Depends, HTTPException, Request, Response, status
from sqlmodel import select
from app.core.engine import SessionDep
from app.core.locks import lock_user
from app.core.security import SESSION_COOKIE, SESSION_LENGTH, hash_session_token, set_session_cookie
from app.models.user import AuthSession, User

async def session_of(session: SessionDep, token: str | None) -> tuple[AuthSession, User] | None:
    """Return the live session row and its member for a `session` cookie value, or None.

    None means missing, unknown, revoked or expired. Read-only: renewal stays in `get_current_user`.
    """
    if not token:
        return None
    return (await session.exec(
        select(AuthSession, User).join(User).where(
            AuthSession.token_hash == hash_session_token(token),
            AuthSession.revoked_at.is_(None),
            AuthSession.expires_at > datetime.now(timezone.utc),
        )
    )).first()

async def get_current_user(request: Request, response: Response, session: SessionDep) -> User:
    """Return the member behind the `session` cookie; 401 if it is missing, unknown, revoked or expired."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in")

    row = await session_of(session, token)
    if row is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session ended, sign in again")

    now = datetime.now(timezone.utc)
    auth_session, user = row
    # Sliding expiry: once less than half the session length is left, push it out to a full length again,
    # so active members stay signed in and inactive ones are signed out. last_active_at is kept to the hour.
    # Writes at most hourly (activity) or every ~3.5 days (renewal), never on every request.
    renew = auth_session.expires_at - now < SESSION_LENGTH / 2
    stale = user.last_active_at is None or now - user.last_active_at > timedelta(hours=1)
    if renew or stale:
        user.last_active_at = now
        if renew:
            auth_session.expires_at = now + SESSION_LENGTH
            set_session_cookie(response, token)
        session.add_all([auth_session, user])
        await session.commit()

    return user

# Put `current_user: CurrentUserDep` in an endpoint's parameters to require a signed-in member.
CurrentUserDep = Annotated[User, Depends(get_current_user)]

async def get_locked_user(user: CurrentUserDep, session: SessionDep) -> User:
    """Return the signed-in member with their row locked until the request commits or fails; 401 as `CurrentUserDep`."""
    return await lock_user(session, user.id)

# Use instead of `CurrentUserDep` on endpoints whose checks and writes must not interleave with another request
# from the same member (settings save, disconnect). Read-only endpoints should not lock.
LockedUserDep = Annotated[User, Depends(get_locked_user)]
