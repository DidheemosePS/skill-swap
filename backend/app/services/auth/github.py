# GitHub sign-in (OAuth 2.0 with PKCE). GitHub gives an access token, not a signed ID token, so after the
# code exchange we ask GitHub's API who the member is. The parts shared with every provider (state cookies,
# callback checks, finding the member, the session) live in flow.py and signin.py.
#
# The sign-in flow, end to end:
#   1. github_login: the browser is sent to GitHub with a random `state` and a PKCE `code_challenge`. The
#      state, the PKCE verifier and `return_to` are kept in short-lived HttpOnly cookies.
#   2. The member signs in at GitHub, which sends the browser back to /auth/github/callback with a one-time `code`.
#   3. github_auth_callback: check `state`, swap `code` (plus the PKCE verifier) for an access token, read the
#      member's GitHub profile with it, find or create the member, start a session and redirect to `return_to`.
#      The GitHub token is used once and never stored; our own `session` cookie is what keeps the member signed in.
# Anything that goes wrong should send the member back to the login page with ?error=, never to a raw error page.
import logging
import os
import httpx2
from urllib.parse import urlencode
from fastapi import Request
from app.core.engine import SessionDep
from app.models.user import AuthProvider
from app.services.auth import flow, signin

GITHUB_CLIENT_ID = os.getenv("GITHUB_CLIENT_ID")
GITHUB_CLIENT_SECRET = os.getenv("GITHUB_CLIENT_SECRET")
GITHUB_REDIRECT_URI = os.getenv("GITHUB_REDIRECT_URI")

logger = logging.getLogger(__name__)

def _authorize_url(state: str, challenge: str, pick_account: bool = False) -> str:
    """Build GitHub's authorize URL with the PKCE challenge, asking only for the public profile (read:user).

    `pick_account` forces GitHub's account picker, so a member signed in to several GitHub accounts can choose one.
    """
    params = {
        "client_id": GITHUB_CLIENT_ID,
        "redirect_uri": GITHUB_REDIRECT_URI,
        "scope": "read:user",
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    }
    if pick_account:
        params["prompt"] = "select_account"
    return f"https://github.com/login/oauth/authorize?{urlencode(params)}"

def github_login(return_to: str, connect: bool = False):
    """Redirect the browser to GitHub's authorize page and set the login cookies, including the PKCE verifier.

    A connect always shows GitHub's account picker, because the browser's current GitHub account is often not the one to link.
    """
    return flow.begin_login(return_to, lambda state, challenge: _authorize_url(state, challenge, pick_account=connect), pkce=True, connect=connect)

async def github_auth_callback(request: Request, session: SessionDep, code: str | None = None, state: str | None = None, error: str | None = None):
    """Verify GitHub's callback, find or create the member and start a session. Commits.

    Every failure (cancelled, bad state, token or profile problem) redirects to /login?error= instead of raising.
    """
    return await signin.handle_callback(request, session, "GitHub", "github", code, state, error, _identity, pkce=True)


async def _identity(request: Request, code: str) -> signin.Identity | None:
    """Swap the code for an access token, read the member's profile with it and return who it names, or None (logged)."""
    # Server to server, with the PKCE verifier from the cookie, so the browser never sees the secret or the token.
    payload = {
        "client_id": GITHUB_CLIENT_ID,
        "client_secret": GITHUB_CLIENT_SECRET,
        "code": code,
        "redirect_uri": GITHUB_REDIRECT_URI,
        "code_verifier": flow.verifier_of(request),
    }

    try:
        async with httpx2.AsyncClient() as client:
            token_response = await client.post("https://github.com/login/oauth/access_token", data=payload, headers={"Accept": "application/json"})

        if token_response.status_code != 200:
            logger.error("GitHub token exchange failed: status=%s body=%s", token_response.status_code, token_response.text)
            return None

        token_data = token_response.json()
        access_token = token_data.get("access_token")

        if not access_token:
            logger.error("GitHub token exchange gave no token: %s", token_data.get("error"))
            return None

    except (httpx2.HTTPError, ValueError):
        # GitHub couldn't be reached (network error or timeout), or answered something that isn't JSON.
        return None

    github_user = await fetch_github_identity(access_token)
    if github_user is None:
        return None

    # `id` never changes, unlike `login` (members can rename), so it identifies the member; `login` is only displayed.
    return signin.Identity(
        AuthProvider.GITHUB, str(github_user["id"]), username=github_user["login"],
        name=github_user.get("name") or github_user["login"],
        avatar_url=github_user.get("avatar_url"), url=github_user.get("html_url"),
    )


async def fetch_github_identity(access_token: str):
    """Return GitHub's profile JSON for the token, or None if GitHub fails, is unreachable or answers non-JSON."""
    headers = {
        "Authorization": f"Bearer {access_token}"
    }

    try: 
        async with httpx2.AsyncClient(timeout=10.0) as client:
            user_res = await client.get("https://api.github.com/user", headers=headers)

            if user_res.status_code != 200:
                logger.error("GitHub profile fetch failed: status=%s", user_res.status_code)
                return None

            return user_res.json()

    except (httpx2.HTTPError, ValueError):
        # GitHub couldn't be reached (network error or timeout), or answered something that isn't JSON.
        return None
    