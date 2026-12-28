import base64
import hashlib
from urllib.parse import parse_qs, urlparse
import pytest
from starlette.requests import Request
from app.services.auth import flow


def request_with(cookies):
    """A callback request carrying these cookies, as the browser would send them."""
    header = "; ".join(f"{k}={v}" for k, v in cookies.items()).encode()
    return Request({"type": "http", "method": "GET", "path": "/", "headers": [(b"cookie", header)] if header else []})


def build_url(state, challenge=None):
    params = f"state={state}" + (f"&code_challenge={challenge}&code_challenge_method=S256" if challenge else "")
    return f"https://provider.example/authorize?{params}"


def set_cookies(response):
    return {c.split("=", 1)[0]: c.split("=", 1)[1].split(";")[0] for c in response.headers.getlist("set-cookie")}


def test_without_pkce_the_login_is_unchanged():
    response = flow.begin_login("/sessions", build_url)
    assert "code_challenge" not in response.headers["location"]
    # oauth_intent is only cleared, never set, so a leftover connect can't turn this sign-in into a link.
    assert set(set_cookies(response)) == {"oauth_state", "return_to", "oauth_intent"}
    assert any(c.startswith("oauth_intent=") and "Max-Age=0" in c for c in response.headers.getlist("set-cookie"))


def test_with_pkce_the_url_carries_the_challenge_and_the_verifier_is_kept_in_a_cookie():
    response = flow.begin_login("/sessions", build_url, pkce=True)
    query = parse_qs(urlparse(response.headers["location"]).query)
    cookies = set_cookies(response)
    verifier = cookies["oauth_verifier"]
    assert 43 <= len(verifier) <= 128
    assert query["code_challenge_method"] == ["S256"]
    # The challenge is the unpadded base64url SHA-256 of the verifier, so the provider can check it later.
    expected = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    assert query["code_challenge"] == [expected]
    assert "=" not in query["code_challenge"][0]
    assert query["state"] == [cookies["oauth_state"]]


def test_each_login_gets_a_new_verifier():
    verifiers = {set_cookies(flow.begin_login("/", build_url, pkce=True))["oauth_verifier"] for _ in range(5)}
    assert len(verifiers) == 5


def test_the_verifier_is_read_back_from_the_cookie():
    assert flow.verifier_of(request_with({"oauth_verifier": "abc"})) == "abc"
    assert flow.verifier_of(request_with({})) is None


def test_a_pkce_callback_without_the_verifier_cookie_is_refused_as_a_state_error():
    request = request_with({"oauth_state": "s1"})
    problem = flow.callback_problem(request, "GitHub", "c", "s1", None, "github", pkce=True)
    assert problem is not None and "error=state" in problem.headers["location"]
    # The same callback is fine for a provider that doesn't use PKCE.
    assert flow.callback_problem(request, "Google", "c", "s1", None, "google") is None


def test_a_pkce_callback_with_the_verifier_cookie_may_go_on():
    request = request_with({"oauth_state": "s1", "oauth_verifier": "v" * 64})
    assert flow.callback_problem(request, "GitHub", "c", "s1", None, "github", pkce=True) is None


@pytest.mark.parametrize("cookie", ["oauth_state", "return_to", "oauth_verifier", "oauth_intent"])
def test_an_error_redirect_clears_every_temporary_cookie(cookie):
    cleared = flow.auth_error_redirect("github").headers.getlist("set-cookie")
    assert any(c.startswith(f"{cookie}=") and "Max-Age=0" in c for c in cleared)


def test_connect_marks_the_flow_with_an_intent_cookie():
    response = flow.begin_login("/settings?tab=account", build_url, connect=True)
    cookies = set_cookies(response)
    assert cookies["oauth_intent"] == "connect"
    login_cookies = flow.begin_login("/", build_url).headers.getlist("set-cookie")
    assert any(c.startswith("oauth_intent=") and "Max-Age=0" in c for c in login_cookies)
