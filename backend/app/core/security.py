from datetime import timedelta
import hashlib
import os
from dotenv import load_dotenv
from fastapi import Response

load_dotenv()

# The cookie that keeps a member signed in. It holds a random token; the database holds only its hash.
SESSION_COOKIE = "session"
# How long a session lasts without use. Active members never hit it: deps.get_current_user slides it forward.
SESSION_LENGTH = timedelta(days=7)
# Cookies are only marked Secure (HTTPS-only) in production, because local dev runs on plain http.
IS_PRODUCTION = os.getenv("ENVIRONMENT") == "production"

def hash_session_token(token: str) -> str:
    """Return the SHA-256 hex of a session token.

    Only the hash is stored, so a leaked auth_sessions row can't be used as a cookie.
    """
    return hashlib.sha256(token.encode()).hexdigest()

def set_session_cookie(response: Response, token: str):
    """Set the session cookie, HttpOnly so an XSS bug can't read it.

    SameSite=Lax keeps other sites' POSTs and background requests from carrying it. It expires with the session.
    """
    response.set_cookie(SESSION_COOKIE, token, httponly=True, secure=IS_PRODUCTION, samesite="lax", max_age=int(SESSION_LENGTH.total_seconds()))
