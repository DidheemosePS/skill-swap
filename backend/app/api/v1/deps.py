from datetime import datetime, timedelta, timezone
from typing import Annotated
from fastapi import Depends, HTTPException, Request, Response, status
from sqlmodel import select
from app.core.engine import SessionDep
from app.core.security import SESSION_COOKIE, SESSION_LENGTH, hash_session_token, set_session_cookie
from app.models.user import AuthSession, User

# Who is making this request. Any endpoint that takes CurrentUserDep runs this first and gets the member,
# or the request stops here with 401. It reads the `session` cookie set at sign-in, hashes it and looks for
# a session row that matches, isn't revoked and hasn't expired.
async def get_current_user(request: Request, response: Response, session: SessionDep) -> User:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in")

    now = datetime.now(timezone.utc)
    row = (await session.exec(
        select(AuthSession, User).join(User).where(
            AuthSession.token_hash == hash_session_token(token),
            AuthSession.revoked_at.is_(None),
            AuthSession.expires_at > now,
        )
    )).first()
    if row is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session ended, sign in again")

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
