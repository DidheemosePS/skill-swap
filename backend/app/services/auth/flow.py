# The browser round trip every provider shares: the short-lived state, return_to and PKCE cookies, the callback
# checks, and where a failure sends the member. Who the member is and their session live in signin.py.
import base64
import hashlib
import logging
import os
import secrets
from typing import Callable
from fastapi import Request, Response, status
from fastapi.responses import RedirectResponse
from app.core.security import IS_PRODUCTION

APP_URL = os.getenv("APP_URL", "http://localhost:5173")

logger = logging.getLogger(__name__)

def clear_temporary_cookies(response: Response) -> None:
    """Delete the short-lived login cookies so the next attempt starts clean."""
    for name in ("oauth_state", "return_to", "oauth_verifier", "oauth_intent"):
        response.delete_cookie(name, httponly=True, samesite="lax", secure=IS_PRODUCTION)

def auth_error_redirect(reason: str, path: str = "/login") -> RedirectResponse:
    """Redirect to `path` with a short `?error=` reason (google, github or state) and clear the login cookies.

    Details go to the server log, never to the browser.
    """
    separator = "&" if "?" in path else "?"
    response = RedirectResponse(url=f"{APP_URL.rstrip('/')}{path}{separator}error={reason}", status_code=status.HTTP_302_FOUND)
    clear_temporary_cookies(response)
    return response

def fail(request: Request, reason: str) -> RedirectResponse:
    """Send a failed callback to where the member started: Settings for a connect, the login page for a sign-in."""
    connecting = request.cookies.get("oauth_intent") == "connect"
    return auth_error_redirect(reason, "/settings?tab=account" if connecting else "/login")


def safe_path(path: str | None) -> str:
    """Return `path` if it stays on this site, else /dashboard, so a crafted link can't redirect off-site."""
    if not path or not path.startswith("/") or path.startswith("//"):
        return "/dashboard"
    return path

def _challenge_of(verifier: str) -> str:
    """Return the PKCE S256 challenge: the unpadded base64url SHA-256 of the verifier (RFC 7636).

    The provider sees only this at login and the verifier at token exchange, so a stolen `code` alone is useless.
    """
    return base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()

def begin_login(return_to: str, authorize_url: Callable[..., str], pkce: bool = False, connect: bool = False) -> RedirectResponse:
    """Redirect the browser to the provider and set the short-lived login cookies (5 minutes, HttpOnly).

    `authorize_url` is called as authorize_url(state), or authorize_url(state, challenge) when `pkce=True`.
    `connect=True` marks the flow as linking a provider to the signed-in member, not signing in.
    """
    return_to = safe_path(return_to)

    # Handed back unchanged by the provider; matching the cookie proves this browser started the sign-in (CSRF).
    state = secrets.token_urlsafe(32)
    cookies = {"oauth_state": state, "return_to": return_to}
    if connect:
        cookies["oauth_intent"] = "connect"
    if pkce:
        verifier = secrets.token_urlsafe(64)  # 86 characters, inside the 43 to 128 the spec allows
        cookies["oauth_verifier"] = verifier
        url = authorize_url(state, _challenge_of(verifier))
    else:
        url = authorize_url(state)

    redirect = RedirectResponse(url=url, status_code=303)
    for key, value in cookies.items():
        redirect.set_cookie(key=key, value=value, httponly=True, secure=IS_PRODUCTION, samesite="lax", max_age=300)
    if not connect:
        # An unfinished connect leaves its intent cookie for up to 5 minutes; a new sign-in must not inherit it.
        redirect.delete_cookie("oauth_intent", httponly=True, samesite="lax", secure=IS_PRODUCTION)
    return redirect


def verifier_of(request: Request) -> str | None:
    """Return the PKCE verifier saved at login, to send as `code_verifier` in the token exchange."""
    return request.cookies.get("oauth_verifier")


def callback_problem(request: Request, provider: str, code: str | None, state: str | None, error: str | None, reason: str, pkce: bool = False) -> RedirectResponse | None:
    """Run the checks every callback needs and return the error redirect for the first failure, else None.

    `reason` is the `?error=` value for provider failures. With `pkce=True`, a missing verifier cookie
    counts as a state failure: this browser didn't start the login.
    """
    # The member cancelled at the provider, or the provider refused.
    if error:
        logger.warning("%s OAuth callback error: error=%s", provider, error)
        return fail(request, reason)

    oauth_state = request.cookies.get("oauth_state")
    if not state or not oauth_state:
        logger.warning("%s OAuth state missing: has_query_state=%s has_cookie_state=%s", provider, bool(state), bool(oauth_state))
        return fail(request, "state")

    # compare_digest takes the same time however much matches, so timing can't reveal the value.
    if not secrets.compare_digest(state, oauth_state):
        logger.warning("%s OAuth state mismatch", provider)
        return fail(request, "state")

    if pkce and not verifier_of(request):
        logger.warning("%s OAuth PKCE verifier cookie missing", provider)
        return fail(request, "state")

    if not code:
        logger.warning("%s OAuth callback missing authorization code", provider)
        return fail(request, reason)
    return None


def return_to_of(request: Request) -> str:
    """Return the landing path saved at login, or /dashboard if it's missing or off-site.

    Missing isn't an error, since the provider already confirmed the member. Cookies can be edited, so it's rechecked.
    """
    return safe_path(request.cookies.get("return_to"))
