from typing import Literal

from fastapi import APIRouter, HTTPException, Request, Response, status
from app.core.engine import SessionDep
from app.services import google_auth

# Sign-in and sign-out. The browser runs the whole sign-in itself (link -> Google -> back to /callback),
# and the result is an HttpOnly `session` cookie that every other endpoint reads through CurrentUserDep.
auth = APIRouter(prefix="/auth", tags=["authentication"])

# Step 1 of sign-in: the "Continue with Google" button links here, and we redirect the browser to Google.
# It's a GET because it's a page the browser opens, not a call the app makes, and it changes nothing
# that matters: it only sets two short-lived cookies. `return_to` is where the member lands afterwards.
@auth.get("/{provider}/login")
def login(provider: Literal["google", "github"], return_to: str = "/dashboard"):
    # GitHub is a placeholder until it's built; 501 tells the frontend plainly instead of quietly using Google.
    # Any provider outside the Literal is refused with 422 before this runs.
    if provider == "github":
        raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "GitHub sign-in isn't available yet")
    return google_auth.google_login(return_to)

# Step 2 of sign-in: Google sends the browser back here with `code` and `state` (or `error` if the member
# cancelled). Google always returns with a GET, so this has to be one. This URL is REDIRECT_URI in .env
# and must also be listed in the Google Cloud console.
@auth.get("/callback")
async def google_auth_callback(request: Request, session: SessionDep, code: str | None = None, state: str | None = None, error: str | None = None):
    return await google_auth.google_auth_callback(request, session, code, state, error)

# Ends the session on this device. Why POST when sign-in is a GET:
# - A cookie is sent with a GET even when another site starts it, as long as it's a top-level navigation
#   (a link, a redirect, window.location). SameSite=Lax allows that on purpose, so links into the app keep
#   people signed in. Link prefetching and chat-app link previews send GETs by themselves too.
#   So if sign-out were a GET, any of those could sign a member out without them asking.
# - SameSite=Lax never sends the cookie on a cross-site POST, and nothing sends a POST by itself,
#   so a POST here only ever comes from our own frontend on purpose.
# Rule for every endpoint: GET only reads or navigates; anything that changes state is POST/PUT/DELETE.
# It returns nothing, so FastAPI answers 204 with an empty body and keeps the cookie deletion header.
@auth.post("/sign-out", status_code=204)
async def sign_out(request: Request, response: Response, session: SessionDep):
    return await google_auth.sign_out(request, response, session)
