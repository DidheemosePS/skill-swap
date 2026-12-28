# Who signs in: finding or creating the member for a provider identity, linking it to a signed-in member,
# and starting or ending a session. The browser round trip itself lives in flow.py.
import logging
import secrets
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Awaitable, Callable
from fastapi import Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy.exc import IntegrityError
from sqlmodel import select, update
from app.api.v1.deps import session_of
from app.core.engine import SessionDep
from app.core.security import IS_PRODUCTION, SESSION_COOKIE, SESSION_LENGTH, hash_session_token, set_session_cookie
from app.models.user import AuthAccount, AuthProvider, AuthSession, User
from app.services.accounts import link_account
from app.services.auth.flow import APP_URL, callback_problem, clear_temporary_cookies, fail, return_to_of

logger = logging.getLogger(__name__)

async def _account_for(session: SessionDep, provider: AuthProvider, provider_account_id: str) -> AuthAccount | None:
    """Return the linked account for this provider identity, or None."""
    return (await session.exec(select(AuthAccount).where(
        AuthAccount.provider == provider,
        AuthAccount.provider_account_id == provider_account_id,
    ))).first()


async def find_or_create_member(
    session: SessionDep, provider: AuthProvider, provider_account_id: str, username: str,
    name: str, avatar_url: str | None, url: str | None = None,
) -> int:
    """Return the member id for this provider account, creating member and account on first sign-in.

    Matches only on the provider's account id, never on email. New members start with is_onboarded False.
    Commits; a lost creation race returns the member the other request created.
    """
    account = await _account_for(session, provider, provider_account_id)
    if account:
        return account.user_id

    db_user = User(name=name, avatar_url=avatar_url)
    db_user.auth_accounts.append(AuthAccount(provider=provider, provider_account_id=provider_account_id, username=username, url=url))
    session.add(db_user)
    try:
        await session.commit()
    except IntegrityError:
        # Two first sign-ins for the same account arrived together and the other one won: the unique
        # (provider, provider_account_id) rejected ours. Drop our member and use the one that was created.
        await session.rollback()
        account = await _account_for(session, provider, provider_account_id)
        if account is None:
            raise
        return account.user_id
    return db_user.id


async def finish_login(session: SessionDep, user_id: int, return_to: str) -> RedirectResponse:
    """Start a session and redirect to `return_to`, signed in. Commits.

    The cookie holds a random token and the database only its hash. Each sign-in gets its own row,
    so signing out on one device leaves the others signed in.
    """
    token = secrets.token_urlsafe(32)
    session.add(AuthSession(token_hash=hash_session_token(token), user_id=user_id, expires_at=datetime.now(timezone.utc) + SESSION_LENGTH))
    await session.commit()

    redirect = RedirectResponse(url=f"{APP_URL.rstrip('/')}{return_to}", status_code=303)
    set_session_cookie(response=redirect, token=token)
    clear_temporary_cookies(redirect)
    return redirect


@dataclass
class Identity:
    """Who a provider says the member is. `account_id` is the provider's permanent id, never an email."""
    provider: AuthProvider
    account_id: str
    username: str
    name: str
    avatar_url: str | None = None
    url: str | None = None


async def connect_identity(request: Request, session: SessionDep, identity: Identity) -> RedirectResponse:
    """Link the identity to the member who started the connect, then return to Settings. Commits.

    The member is read from the `session` cookie now, not at the start, so a session that ended meanwhile
    gives ?error=session. The session itself is untouched: no new session row, no cookie change.
    """
    row = await session_of(session, request.cookies.get(SESSION_COOKIE))
    if row is None:
        return fail(request, "session")

    problem = await link_account(
        session, row[1].id, identity.provider, identity.account_id, identity.username, identity.url,
    )
    if problem:
        return fail(request, problem)

    redirect = RedirectResponse(url=f"{APP_URL.rstrip('/')}{return_to_of(request)}", status_code=303)
    clear_temporary_cookies(redirect)
    return redirect


async def sign_in(request: Request, session: SessionDep, identity: Identity) -> RedirectResponse:
    """Find or create the member for this identity, start a session and redirect to where they began. Commits.

    A callback that began as a connect (`oauth_intent=connect`) links to the signed-in member instead.
    """
    if request.cookies.get("oauth_intent") == "connect":
        return await connect_identity(request, session, identity)
    user_id = await find_or_create_member(
        session, identity.provider, identity.account_id, identity.username,
        identity.name, identity.avatar_url, identity.url,
    )
    return await finish_login(session, user_id, return_to_of(request))


async def handle_callback(
    request: Request, session: SessionDep, provider: str, reason: str,
    code: str | None, state: str | None, error: str | None,
    fetch_identity: Callable[[Request, str], Awaitable[Identity | None]], pkce: bool = False,
) -> RedirectResponse:
    """Run a provider's callback: shared checks, then `fetch_identity`, then sign-in.

    `fetch_identity(request, code)` returns the member's Identity, or None after logging why it failed.
    Every failure redirects with `?error=` rather than raising.
    """
    problem = callback_problem(request, provider, code, state, error, reason, pkce)
    if problem:
        return problem

    identity = await fetch_identity(request, code)
    if identity is None:
        return fail(request, reason)
    return await sign_in(request, session, identity)


async def sign_out(request: Request, response: Response, session: SessionDep):
    """Revoke this device's session row and clear the cookie. Commits.

    Revoked, not deleted, so the cookie stops working even if the browser keeps it.
    Signing out without a session still succeeds, since the result is already true.
    """
    token = request.cookies.get(SESSION_COOKIE)

    if token:
        await session.exec(
            update(AuthSession)
            .where(AuthSession.token_hash == hash_session_token(token), AuthSession.revoked_at.is_(None))
            .values(revoked_at=datetime.now(timezone.utc))
        )
        await session.commit()

    response.delete_cookie(key=SESSION_COOKIE, httponly=True, samesite="lax", secure=IS_PRODUCTION)
