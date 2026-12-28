from typing import Literal

from fastapi import APIRouter, Request, Response
from app.api.v1.deps import CurrentUserDep
from app.core.engine import SessionDep
from app.services.auth import flow, github as github_auth, google as google_auth, signin
from app.services.accounts import list_connected_accounts

# The browser runs the whole sign-in itself (link -> Google or GitHub -> back to /{provider}/callback);
# the result is the HttpOnly `session` cookie that CurrentUserDep reads on every other endpoint.
auth = APIRouter(prefix="/auth", tags=["authentication"])

@auth.get("/{provider}/login")
def login(provider: Literal["google", "github"], return_to: str = "/dashboard"):
    """Redirect the browser to the provider's sign-in page; `return_to` is where the member lands afterwards.

    No session needed; 422 for an unknown provider. A GET because the browser opens it as a page, and it
    only sets short-lived cookies (state, return_to and, for GitHub, the PKCE verifier).
    """
    if provider == "github":
        return github_auth.github_login(return_to)
    return google_auth.google_login(return_to)

@auth.get("/{provider}/callback")
async def auth_callback(provider: Literal["google", "github"], request: Request, session: SessionDep, code: str | None = None, state: str | None = None, error: str | None = None):
    """Finish sign-in after the provider redirects back with `code` and `state` (or `error` if cancelled).

    No session needed; a failure redirects to /login?error=, and 422 means an unknown provider. Each provider's
    URL is registered separately: GOOGLE_REDIRECT_URI and GITHUB_REDIRECT_URI in .env and in the provider's console.
    """
    if provider == "github":
        return await github_auth.github_auth_callback(request, session, code, state, error)
    return await google_auth.google_auth_callback(request, session, code, state, error)

@auth.post("/sign-out", status_code=204)
async def sign_out(request: Request, response: Response, session: SessionDep):
    """End this device's session and clear the cookie.

    No session needed; always 204. A POST, unlike sign-in, because SameSite=Lax cookies ride along on
    top-level GETs, so link prefetching or chat previews could otherwise sign a member out. Rule for every
    endpoint: GET only reads or navigates; state changes are POST, PUT or DELETE.
    """
    return await signin.sign_out(request, response, session)

@auth.get("/{provider}/connect")
async def connect_account_route(current_user: CurrentUserDep, session: SessionDep, provider: Literal["google", "github"]):
    """Redirect the signed-in member to the provider to link another account; they return to Settings.

    Requires a session; 401 otherwise, 422 for an unknown provider. If the member already has this provider,
    redirects to /settings?tab=account&error=provider without leaving the app. Linking happens in the callback.
    """
    if any(account.provider == provider for account in await list_connected_accounts(session, current_user.id)):
        return flow.auth_error_redirect("provider", "/settings?tab=account")

    if provider == "github":
        return github_auth.github_login(return_to="/settings?tab=account", connect=True)
    return google_auth.google_login(return_to="/settings?tab=account", connect=True)
