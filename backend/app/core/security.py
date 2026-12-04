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
    # Only the hash is stored, so a leaked auth_sessions row can't be used as a cookie.
    return hashlib.sha256(token.encode()).hexdigest()

# HttpOnly: page scripts can't read it, so an XSS bug can't steal the session.
# SameSite=Lax: other sites can't make the browser send it with their POSTs or background requests.
# max_age: the browser forgets it when the session would expire anyway.
def set_session_cookie(response: Response, token: str):
    response.set_cookie(SESSION_COOKIE, token, httponly=True, secure=IS_PRODUCTION, samesite="lax", max_age=int(SESSION_LENGTH.total_seconds()))
