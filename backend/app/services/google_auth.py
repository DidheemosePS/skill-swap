# Google sign-in (OAuth 2.0 / OpenID Connect) and sign-out.
#
# The sign-in flow, end to end:
#   1. google_login: the browser is sent to Google with a random `state`. We also keep that `state` and the
#      page to come back to (`return_to`) in two short-lived cookies.
#   2. The member signs in at Google, which sends the browser back to /auth/callback with a one-time `code`.
#   3. google_auth_callback: check `state` matches the cookie, swap `code` for Google's signed ID token,
#      verify the token, find or create the member, start a session, set the `session` cookie and
#      redirect to `return_to`.
# Anything that goes wrong sends the member back to the login page with ?error=, never to a raw error page.
import logging
import os
import secrets
import httpx2
import jwt
from datetime import datetime, timezone
from urllib.parse import urlencode
from fastapi import Request, Response, status
from fastapi.responses import RedirectResponse
from sqlmodel import select, update
from app.core.engine import SessionDep
from app.core.security import IS_PRODUCTION, SESSION_COOKIE, SESSION_LENGTH, hash_session_token, set_session_cookie
from app.models.user import AuthAccount, AuthProvider, AuthSession, User

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
REDIRECT_URI = os.getenv("REDIRECT_URI")
# The frontend's address: where the member lands after signing in (or failing to).
APP_URL = os.getenv("APP_URL", "http://localhost:5173")

# Google's public keys, used to check that an ID token really was signed by Google.
# One shared client caches them, so they aren't downloaded again on every sign-in.
GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
jwts_client = jwt.PyJWKClient(GOOGLE_JWKS_URL)

logger = logging.getLogger(__name__)

# Sends the member back to the frontend's login page with a short reason (?error=google or ?error=state)
# that the page can turn into a message. The details go to the server log, not to the browser.
# It also clears the two temporary sign-in cookies, so a retry starts clean.
def _auth_error_redirect(reason: str = "google") -> RedirectResponse:
    base_url = APP_URL.rstrip("/")
    response = RedirectResponse(
        url=f"{base_url}/login?error={reason}",
        status_code=status.HTTP_302_FOUND,
    )
    response.delete_cookie(
        "oauth_state",
        httponly=True,
        samesite="lax",
        secure=IS_PRODUCTION,
    )
    response.delete_cookie(
        "return_to",
        httponly=True,
        samesite="lax",
        secure=IS_PRODUCTION,
    )
    return response

def _safe_path(path: str | None) -> str:
    # Only same-site paths, so a crafted link can't send someone off-site after sign-in.
    if not path or not path.startswith("/") or path.startswith("//"):
        return "/dashboard"
    return path

# Step 1: redirect the browser to Google's sign-in page.
def google_login(return_to: str):
    return_to = _safe_path(return_to)
    
    # A random value Google hands back unchanged. Checking it in the callback proves the sign-in was
    # started here, by this browser, and not by another site forging a callback (CSRF).
    state = secrets.token_urlsafe(32)

    params = {
        "response_type": "code",
        "client_id": GOOGLE_CLIENT_ID,
        # Only the member's Google ID, name, email and photo; nothing else from their account.
        "scope": "openid email profile",
        "redirect_uri": REDIRECT_URI,
        "state": state
    }
    google_provider_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"
    redirect = RedirectResponse(url=google_provider_url, status_code=303)
    # Both cookies live 5 minutes: long enough to sign in at Google, short enough not to linger.
    # They're HttpOnly, so page scripts can't read or change them.
    redirect.set_cookie(
        key="oauth_state",
        value=state,
        httponly=True,
        secure=IS_PRODUCTION,
        samesite="lax",
        max_age=300,
        )
    redirect.set_cookie(
        key="return_to",
        value=return_to,
        httponly=True,
        secure=IS_PRODUCTION,
        samesite="lax",
        max_age=300,
        )
    return redirect

# Step 3: Google has sent the browser back. Each check below fails safe, back to the login page.
async def google_auth_callback(request: Request, session: SessionDep, code: str | None = None, state: str | None = None, error: str | None = None):
    
    # The member cancelled at Google, or Google refused.
    if error:
        logger.warning("Google OAuth callback error: error=%s", error)
        return _auth_error_redirect("google")
    
    oauth_state = request.cookies.get("oauth_state")
    # A missing return_to cookie isn't an error: the member is already confirmed by Google by now, so
    # they just land on the dashboard. It's checked again because a cookie can be edited.
    return_to = _safe_path(request.cookies.get("return_to"))
    
    if not state or not oauth_state:
        logger.warning(
            "Google OAuth state missing: has_query_state=%s has_cookie_state=%s",
            bool(state),
            bool(oauth_state),
        )
        return _auth_error_redirect("state")

    # compare_digest takes the same time however much matches, so timing can't reveal the value.
    if not secrets.compare_digest(state, oauth_state):
        logger.warning("Google OAuth state mismatch")
        return _auth_error_redirect("state")

    if not code:
        logger.warning("Google OAuth callback missing authorization code")
        return _auth_error_redirect("google")

    # Swap the one-time code for Google's ID token. This call is server to server, with our client
    # secret, so the browser never sees the secret or the token.
    token_url = "https://oauth2.googleapis.com/token"
    payload = {
        "code": code,
        "client_id": GOOGLE_CLIENT_ID,
        "client_secret": GOOGLE_CLIENT_SECRET,
        "redirect_uri": REDIRECT_URI,
        "grant_type": "authorization_code",
    }

    try:
        async with httpx2.AsyncClient() as client:
            token_response = await client.post(token_url, data=payload)

        if token_response.status_code != 200:
            logger.error(
                "Google token exchange failed: status=%s body=%s",
                token_response.status_code,
                token_response.text,
            )
            return _auth_error_redirect("google")

        id_token = token_response.json().get("id_token")
    except httpx2.HTTPError:
        # Google couldn't be reached (network error or timeout).
        return _auth_error_redirect("google")

    # The ID token is a JWT signed by Google. Checking the signature and that it was issued for our
    # client ID (audience) means nobody can hand us a made-up or someone else's token.
    try:
        signing_key = jwts_client.get_signing_key_from_jwt(id_token)
        google_user_info = jwt.decode(id_token, key=signing_key.key, algorithms=["RS256"], audience=GOOGLE_CLIENT_ID)
    except jwt.PyJWTError:
        return _auth_error_redirect("google")

    # A member is found by their Google account ID ("sub"), which never changes, not by email, which can.
    account = (await session.exec(select(AuthAccount).where(
        AuthAccount.provider == AuthProvider.GOOGLE,
        AuthAccount.provider_account_id == google_user_info["sub"],
    ))).first()

    if account:
        user_id = account.user_id
    else:
        # First sign-in: create the member and link their Google account. is_onboarded starts False,
        # so the frontend sends them to onboarding.
        email = google_user_info.get("email")
        db_user = User(name=google_user_info.get("name") or email, avatar_url=google_user_info.get("picture"))
        db_user.auth_accounts.append(AuthAccount(
            provider=AuthProvider.GOOGLE,
            provider_account_id=google_user_info["sub"],
            username=email,
        ))
        session.add(db_user)
        await session.commit()
        user_id = db_user.id

    # Start a session: a random token goes in the cookie, only its hash goes in the database.
    # Each sign-in gets its own row, so signing out on one device leaves the others signed in.
    session_token_raw = secrets.token_urlsafe(32)
    session_token_hash = hash_session_token(session_token_raw)

    now = datetime.now(timezone.utc)
    expires_at = now + SESSION_LENGTH

    session.add(AuthSession(token_hash=session_token_hash, user_id=user_id, expires_at=expires_at))
    await session.commit()

    # Back to the frontend, signed in. The temporary sign-in cookies are no longer needed.
    redirect_response = RedirectResponse(url=f"{APP_URL.rstrip('/')}{return_to}", status_code=303)
    set_session_cookie(response=redirect_response, token=session_token_raw)
    redirect_response.delete_cookie(
        key="oauth_state",
        httponly=True, 
        samesite="lax", 
        secure=IS_PRODUCTION
    )
    redirect_response.delete_cookie(
        "return_to",
        httponly=True,
        samesite="lax",
        secure=IS_PRODUCTION,
    )
    return redirect_response

# Ends the session on this device (see the endpoint in api/v1/endpoints/auth.py for why it's a POST).
# The session row is revoked rather than deleted, so the cookie stops working even if the browser keeps it.
# Signing out without a session still succeeds: the result the member wants, signed out, is already true.
async def sign_out(request: Request, response: Response, session: SessionDep):
    session_token_raw = request.cookies.get(SESSION_COOKIE)

    if session_token_raw:
        session_token_hash = hash_session_token(session_token_raw)
        now = datetime.now(timezone.utc)

        stmt = (
                update(AuthSession)
                .where(
                    AuthSession.token_hash == session_token_hash,
                    AuthSession.revoked_at.is_(None),
                )
                .values(revoked_at=now)
            )
        await session.exec(stmt)
        await session.commit()
    
    # The browser drops the cookie when it sees this; nothing is returned, so the endpoint answers 204.
    response.delete_cookie(key=SESSION_COOKIE, httponly=True, samesite="lax", secure=IS_PRODUCTION)