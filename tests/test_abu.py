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


@pytest.mark.parametrize("question, evidence", [
    ("How are you (Abu Prompt) architected?", "scheduled Python system"),
    ("How does this chat work?", "in-page companion"),
    ("How are duplicate scheduled posts prevented?", "14-day"),
    ("What are the pre-publish guardrails for provenance?", "Nothing ships"),
    ("How is Clinical Guidance Q&A evaluated?", "research and engineering prototype"),
    ("What does the evaluation benchmark measure?", "fixed benchmarks"),
    ("What technologies does Alaa use?", "Python backend engineering"),
])
def test_engineering_notes_citation(chat, page, site, question, evidence):
    submit(chat, question)
    answer = chat.get_by_role("log")
    expect(answer).to_contain_text(evidence)
    expect(answer.get_by_role("button", name="Decision simulator")).to_have_count(0)
    expect(answer.get_by_role("link", name="Decision simulator")).to_have_count(0)
    notes_link = answer.get_by_role("link", name="Engineering notes")
    expect(notes_link).to_have_count(1)
    notes_link.click()
    expect(chat).to_have_count(0)
    expect(page).to_have_url(site + "#journal")
    expect(page.locator("#journal")).to_be_focused()
    expect(page.locator("#journal")).to_be_in_viewport()


def test_handoff(chat, page):
    chat.get_by_role("button", name="Resume Assistant").click()
    chat.get_by_role("button", name="Read case study").click()
    expect(chat).to_have_count(0)
    case = page.get_by_role("dialog", name="Resume Assistant")
    expect(case).to_be_visible()
    case.get_by_role("button", name="Close").click()
    expect(page.get_by_role("button", name="Ask Abu Prompt")).to_be_focused()
