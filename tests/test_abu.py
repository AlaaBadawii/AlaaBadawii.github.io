import pytest
from playwright.sync_api import expect


def submit(chat, question):
    box = chat.get_by_role("textbox")
    box.fill(question)
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(1)
    expect(box).to_be_enabled()


@pytest.mark.parametrize("question, evidence", [
    ("How does Quizey handle retries?", "idempotency"),
    ("How is Clinical Guidance evaluated?", "Precision@1"),
    ("What does Resume Assistant do?", "PDF"),
])
def test_project_answers(chat, question, evidence):
    submit(chat, question)
    expect(chat.get_by_role("log")).to_contain_text(evidence)


def test_unknown_and_suggestions(chat):
    submit(chat, "What is the weather?")
    expect(chat.get_by_role("log")).to_contain_text("Out of verified scope")
    chat.get_by_role("log").get_by_role("button", name="Quizey").click()
    expect(chat.get_by_role("log")).to_contain_text("idempotency")


def test_citation(chat, page, site):
    chat.get_by_role("button", name="Clinical Guidance Q&A").click()
    chat.get_by_role("link", name="Clinical Guidance").click()
    expect(chat).to_have_count(0)
    expect(page).to_have_url(site + "#clinical-project")
    expect(page.locator("#clinical-project")).to_be_focused()
    expect(page.locator("#clinical-project")).to_be_in_viewport()


def test_handoff(chat, page):
    chat.get_by_role("button", name="Resume Assistant").click()
    chat.get_by_role("button", name="Read case study").click()
    expect(chat).to_have_count(0)
    case = page.get_by_role("dialog", name="Resume Assistant")
    expect(case).to_be_visible()
    case.get_by_role("button", name="Close").click()
    expect(page.get_by_role("button", name="Ask Abu Prompt")).to_be_focused()
