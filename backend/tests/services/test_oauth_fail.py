import asyncio
from urllib.parse import parse_qs, urlparse
from app.models.user import AuthProvider
from app.services.auth import flow, signin
from tests.services.test_oauth_pkce import request_with


def test_a_failed_sign_in_goes_to_the_login_page():
    redirect = flow.fail(request_with({}), "github")
    url = urlparse(redirect.headers["location"])
    assert url.path == "/login" and parse_qs(url.query) == {"error": ["github"]}


def test_a_failed_connect_goes_back_to_settings_keeping_its_tab():
    redirect = flow.fail(request_with({"oauth_intent": "connect"}), "taken")
    url = urlparse(redirect.headers["location"])
    assert url.path == "/settings" and parse_qs(url.query) == {"tab": ["account"], "error": ["taken"]}


def test_the_connect_marker_is_cleared_with_the_other_login_cookies():
    cleared = flow.fail(request_with({"oauth_intent": "connect"}), "state").headers.getlist("set-cookie")
    assert any(c.startswith("oauth_intent=") and "Max-Age=0" in c for c in cleared)


def test_a_provider_that_finds_nobody_fails_without_creating_a_session():
    async def nobody(request, code):
        return None

    request = request_with({"oauth_state": "s1"})
    # No session is needed: handle_callback returns before it touches the database.
    redirect = asyncio.run(signin.handle_callback(request, None, "Test", "github", "c", "s1", None, nobody))
    assert parse_qs(urlparse(redirect.headers["location"]).query) == {"error": ["github"]}


def test_a_provider_gets_the_code_and_the_request():
    seen = {}

    async def spy(request, code):
        seen["code"], seen["request"] = code, request
        return None

    request = request_with({"oauth_state": "s1"})
    asyncio.run(signin.handle_callback(request, None, "Test", "google", "the-code", "s1", None, spy))
    assert seen == {"code": "the-code", "request": request}


def test_an_identity_holds_the_providers_id_not_an_email_by_default():
    identity = signin.Identity(AuthProvider.GITHUB, "42", username="ana", name="Ana")
    assert (identity.account_id, identity.avatar_url, identity.url) == ("42", None, None)
