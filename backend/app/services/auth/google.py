# Google sign-in (OAuth 2.0 / OpenID Connect). The parts shared with every provider (state cookies, callback
# checks, finding the member, the session) live in flow.py and signin.py.
#
# The sign-in flow, end to end:
#   1. google_login: the browser is sent to Google with a random `state`, kept with `return_to` in two
#      short-lived cookies.
#   2. The member signs in at Google, which sends the browser back to /auth/google/callback with a one-time `code`.
#   3. google_auth_callback: check `state`, swap `code` for Google's signed ID token, verify the token, find
#      or create the member, start a session and redirect to `return_to`.
# Anything that goes wrong sends the member back to the login page with ?error=, never to a raw error page.
import logging
import os
import httpx2
import jwt
from urllib.parse import urlencode
from fastapi import Request
from app.core.engine import SessionDep
from app.models.user import AuthProvider
from app.services.auth import flow, signin

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI")

# Google's public keys, used to check that an ID token really was signed by Google.
# One shared client caches them, so they aren't downloaded again on every sign-in.
GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
jwts_client = jwt.PyJWKClient(GOOGLE_JWKS_URL)

logger = logging.getLogger(__name__)


def _authorize_url(state: str, pick_account: bool = False) -> str:
    """Build Google's authorize URL, asking only for the member's id, name, email and photo.

    `pick_account` forces Google's account chooser, so a connect can use a different Google account.
    """
    params = {
        "response_type": "code",
        "client_id": GOOGLE_CLIENT_ID,
        "scope": "openid email profile",
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "state": state,
    }
    if pick_account:
        params["prompt"] = "select_account"
    return f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"


def google_login(return_to: str, connect: bool = False):
    """Redirect the browser to Google's sign-in page and set the short-lived login cookies."""
    return flow.begin_login(return_to, lambda state: _authorize_url(state, pick_account=connect), connect=connect)


async def google_auth_callback(request: Request, session: SessionDep, code: str | None = None, state: str | None = None, error: str | None = None):
    """Verify Google's callback, find or create the member and start a session. Commits.

    Every failure (cancelled, bad state, token or ID-token problem) redirects to /login?error= instead of raising.
    """
    return await signin.handle_callback(request, session, "Google", "google", code, state, error, _identity)


async def _identity(request: Request, code: str) -> signin.Identity | None:
    """Swap the code for Google's ID token, verify it and return who it names, or None (logged) on any failure."""
    # Server to server, so the browser never sees the client secret or the token.
    payload = {
        "code": code,
        "client_id": GOOGLE_CLIENT_ID,
        "client_secret": GOOGLE_CLIENT_SECRET,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "grant_type": "authorization_code",
    }

    try:
        async with httpx2.AsyncClient() as client:
            token_response = await client.post("https://oauth2.googleapis.com/token", data=payload)

        if token_response.status_code != 200:
            logger.error("Google token exchange failed: status=%s body=%s", token_response.status_code, token_response.text)
            return None

        id_token = token_response.json().get("id_token")
    except (httpx2.HTTPError, ValueError):
        # Google couldn't be reached (network error or timeout), or answered something that isn't JSON.
        return None

    # A 200 without an ID token isn't a sign-in; refuse it here rather than hand None to the verifier below.
    if not id_token:
        logger.error("Google token exchange gave no id_token")
        return None

    # Checking the signature and the audience (our client ID) rejects made-up or other apps' tokens.
    try:
        signing_key = jwts_client.get_signing_key_from_jwt(id_token)
        google_user = jwt.decode(id_token, key=signing_key.key, algorithms=["RS256"], audience=GOOGLE_CLIENT_ID)
    except jwt.PyJWTError:
        return None

    # `sub` never changes, unlike the email, so it identifies the member; the email is only the displayed username.
    email = google_user.get("email")
    return signin.Identity(
        AuthProvider.GOOGLE, google_user["sub"], username=email,
        name=google_user.get("name") or email, avatar_url=google_user.get("picture"),
    )
