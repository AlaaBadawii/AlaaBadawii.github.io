import pytest
from playwright.sync_api import expect

from .test_abu import submit

RESUME = "https://drive.google.com/file/d/1C2etq_0Jk8wjoNWc31iCLsB6aU7xdXe0/view?usp=drive_link"


class KnownDefect(AssertionError):
    """Only explicit reproductions of the documented symptom may xfail."""


def known(reason):
    return pytest.mark.xfail(strict=True, raises=KnownDefect, reason=reason)


@known("QA-01 Missing official résumé link")
def test_resume(page):
    expect(page.get_by_role("navigation")).to_be_visible()
    links = page.get_by_role("link").all()
    if not any(link.get_attribute("href") == RESUME and link.is_visible() for link in links):
        raise KnownDefect("No visible link to the official Drive document")


@known("QA-02 Quizey deployment question routes to Clinical Guidance")
def test_project_scope(chat):
    submit(chat, "How is Quizey deployed?")
    answer = chat.locator(".bot").inner_text()
    assert answer.strip()
    if "Clinical Guidance" in answer:
        raise KnownDefect(answer)
    assert "Quizey" in answer or "Out of verified scope" in answer


@known("QA-03 Typed submission drops input focus to body")
def test_followup_focus(chat, page):
    submit(chat, "What is Quizey?")
    expect(chat.get_by_role("log")).to_contain_text("idempotency")
    if page.evaluate("document.activeElement === document.body"):
        raise KnownDefect("Focus lost after delivery")
    expect(chat.get_by_role("textbox")).to_be_focused()


@known("QA-04 Back leaves project modal open on home history entry")
def test_modal_back(page, site):
    page.get_by_role("link", name="Work", exact=True).click()
    expect(page).to_have_url(site + "#projects")
    page.locator('[data-dialog="quizey"]').click()
    modal = page.get_by_role("dialog", name="Quizey")
    expect(modal).to_be_visible()
    page.go_back()
    if page.url == site and modal.is_visible():
        raise KnownDefect("Home URL while project dialog remains active")
    expect(modal).to_have_count(0)
    expect(page.locator("html")).not_to_have_css("overflow", "hidden")


@pytest.mark.parametrize("page", [(375, 812)], indirect=True)
@known("QA-05 Mobile reply starts above the visible log")
def test_answer_start(chat):
    chat.get_by_role("button", name="Abu Prompt architecture").click()
    answer = chat.locator(".bot")
    expect(answer).to_be_visible()
    log = chat.get_by_role("log").bounding_box()
    top = answer.bounding_box()["y"]
    if top < log["y"] - 1:
        raise KnownDefect("First lines scrolled out of view")
    assert top < log["y"] + log["height"]


@known("QA-06 GitHub contact mark wraps vertically")
def test_github_mark(page):
    link = page.get_by_role("link", name="GitHub")
    expect(link).to_be_visible()
    mark = link.locator(".contact-icon")
    expect(mark).to_be_visible()
    if mark.evaluate("e => e.scrollHeight > e.clientHeight + 1"):
        raise KnownDefect("Mark overflows its height")
