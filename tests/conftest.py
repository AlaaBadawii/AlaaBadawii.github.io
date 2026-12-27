import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

import pytest
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def pytest_addoption(parser):
    parser.addoption("--capture-references", action="store_true",
                     help="Save four full-page homepage PNGs under test-artifacts/")


class StaticHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Browser fixture reports HTTP failures.


@pytest.fixture(scope="session")
def site():
    handler = partial(StaticHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            thread.join()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv("TEST_CHROMIUM"))
        try:
            yield browser
        finally:
            browser.close()


@pytest.fixture
def page(browser, site, request):
    width, height = getattr(request, "param", (1366, 768))
    context = browser.new_context(
        viewport={"width": width, "height": height},
        is_mobile=width <= 768, has_touch=width <= 768,
        reduced_motion="reduce", service_workers="block",
    )
    errors = []

    def local_only(route):
        if route.request.url.startswith(site):
            route.continue_()
        else:
            errors.append(f"External request: {route.request.url}")
            route.abort()

    try:
        context.route("**/*", local_only)
        tab = context.new_page()
        tab.on("pageerror", lambda error: errors.append(str(error)))
        tab.on("response", lambda r: errors.append(f"{r.status}: {r.url}") if r.status >= 400 else None)
        assert tab.goto(site).ok
        tab.evaluate("document.fonts.ready")
        yield tab
    finally:
        context.close()
        assert not errors, errors


@pytest.fixture
def chat(page):
    page.get_by_role("button", name="Ask Abu Prompt").click()
    dialog = page.get_by_role("dialog", name="Abu Prompt")
    expect(dialog.get_by_role("textbox")).to_be_focused()
    return dialog
