import pytest
from playwright.sync_api import expect

from .test_abu import submit


def test_project_scope(chat):
    submit(chat, "How is Quizey deployed?")
    answer = chat.locator(".bot").inner_text()
    assert answer.strip()
    assert "Clinical Guidance" not in answer
    assert "Quizey" in answer
    assert "Out of verified scope" in answer
    expect(chat.locator(".abu-cite")).to_have_count(0)


def test_followup_focus(chat, page):
    submit(chat, "What is Quizey?")
    expect(chat.get_by_role("log")).to_contain_text("idempotency")
    assert page.evaluate("document.activeElement !== document.body")
    expect(chat.get_by_role("textbox")).to_be_focused()


@pytest.mark.parametrize("page", [(375, 812)], indirect=True)
def test_answer_start(chat):
    chat.get_by_role("button", name="Abu Prompt architecture").click()
    answer = chat.locator(".bot")
    expect(answer).to_be_visible()
    log_el = chat.get_by_role("log")
    log = log_el.bounding_box()
    top = answer.bounding_box()["y"]
    assert top >= log["y"] - 1
    assert top < log["y"] + log["height"]
    # Verify remaining content and citations remain accessible by scrolling.
    log_el.evaluate("e => { e.scrollTop = e.scrollHeight; }")
    expect(chat.locator(".abu-cite").last).to_be_in_viewport()
