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


@pytest.mark.parametrize("question, project_label", [
    ("How is Quizey deployed?", "Quizey"),
    ("How is Resume Assistant deployed?", "Resume Assistant"),
    ("How is Abu Prompt deployed?", "Abu Prompt"),
    ("Does Quizey use Chroma?", "Quizey"),
])
def test_scoped_unknown_prevents_cross_project_bleed(chat, question, project_label):
    submit(chat, question)
    bot = chat.locator(".bot")
    text = bot.inner_text()
    assert "Out of verified scope" in text
    assert project_label in text
    assert "Clinical Guidance" not in text
    expect(bot.locator(".abu-cite")).to_have_count(0)


def test_clinical_deployment_flagged_as_unresolved(chat):
    submit(chat, "How is Clinical Guidance Q&A deployed?")
    bot = chat.locator(".bot")
    text = bot.inner_text()
    assert "Out of verified scope" in text
    assert "Clinical Guidance Q&A" in text
    assert "unresolved evidence" in text
    expect(bot.locator(".abu-cite")).to_have_count(0)


def test_immediate_delivery_keyboard_followup_and_no_focus_steal(chat, page):
    box = chat.get_by_role("textbox")
    box.fill("What is Quizey?")
    box.press("Enter")
    # Immediate synchronous delivery without artificial 600ms delay.
    assert chat.locator(".bot").count() == 1
    expect(box).to_be_focused()
    expect(box).to_have_value("")

    # Duplicate/empty Enter does not append empty messages.
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(1)
    expect(chat.locator(".user")).to_have_count(1)

    # Second typed question works immediately without re-focusing.
    box.type("How does Resume Assistant work?")
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(2)
    expect(box).to_be_focused()

    # Clicking a quick-prompt chip does not steal focus back to the textbox.
    chip = chat.get_by_role("button", name="Clinical Guidance Q&A")
    chip.click()
    expect(chat.locator(".bot")).to_have_count(3)
    expect(box).not_to_be_focused()


def test_append_only_preserves_existing_nodes(chat, page):
    submit(chat, "What is Quizey?")
    page.evaluate("""() => {
        window.__firstUser = document.querySelector('#abu-msgs .user');
        window.__firstBot = document.querySelector('#abu-msgs .bot');
        window.__firstCite = document.querySelector('#abu-msgs .abu-cite');
    }""")
    chat.get_by_role("button", name="Resume Assistant").click()
    expect(chat.locator(".bot")).to_have_count(2)
    preserved = page.evaluate("""() => ({
        user: document.querySelectorAll('#abu-msgs .user')[0] === window.__firstUser,
        bot: document.querySelectorAll('#abu-msgs .bot')[0] === window.__firstBot,
        cite: document.querySelectorAll('#abu-msgs .abu-cite')[0] === window.__firstCite,
    })""")
    assert preserved == {"user": True, "bot": True, "cite": True}


@pytest.mark.parametrize("page", [(667, 375), (375, 812)], indirect=True)
def test_long_answer_scroll_and_composer_on_short_viewports(chat):
    chat.get_by_role("button", name="Abu Prompt architecture").click()
    answer = chat.locator(".bot")
    expect(answer).to_be_visible()
    log_el = chat.get_by_role("log")
    log = log_el.bounding_box()
    top = answer.bounding_box()["y"]
    assert top >= log["y"] - 1
    assert top < log["y"] + log["height"]
    expect(chat.get_by_role("textbox")).to_be_in_viewport()
    expect(chat.get_by_role("button", name="Ask", exact=True)).to_be_in_viewport()
    log_el.evaluate("e => { e.scrollTop = e.scrollHeight; }")
    expect(chat.locator(".abu-cite").last).to_be_in_viewport()


def test_resume_access_handoff_from_abu_prompt(chat, page):
    submit(chat, "Where can I download Alaa's résumé?")
    answer = chat.get_by_role("log")
    expect(answer).to_contain_text("Alaa_Badawii_Software_AI_Engineer.pdf")
    answer.get_by_role("button", name="Résumé").click()
    expect(chat).to_have_count(0)
    resume_dlg = page.get_by_role("dialog", name="Résumé")
    expect(resume_dlg).to_be_visible()
    expect(resume_dlg.get_by_role("link", name="Preview PDF (opens in a new tab)", exact=True)).to_have_attribute(
        "href", "assets/Alaa_Badawii_Software_AI_Engineer.pdf"
    )
    expect(resume_dlg.get_by_role("link", name="Download PDF")).to_have_attribute(
        "download", "Alaa_Badawii_Software_AI_Engineer_Resume.pdf"
    )
    resume_dlg.get_by_role("button", name="Close").click()
    expect(page.get_by_role("button", name="Ask Abu Prompt")).to_be_focused()


@pytest.mark.parametrize("question, cite_label, dialog_title", [
    ("How does Quizey handle retries?", "Note: The submission that arrived twice", "The submission that arrived twice"),
    ("How does Quizey handle Redis outages?", "Note: Choosing to fail closed", "Choosing to fail closed"),
    ("How does Resume Assistant handle privacy and PDF checks?", "Note: How much should the model see?", "How much should the model see?"),
])
def test_specific_engineering_note_citation_handoff(chat, page, question, cite_label, dialog_title):
    submit(chat, question)
    chat.get_by_role("log").get_by_role("button", name=cite_label).click()
    expect(chat).to_have_count(0)
    note_dlg = page.get_by_role("dialog", name=dialog_title)
    expect(note_dlg).to_be_visible()
    note_dlg.get_by_role("button", name="Close").click()
    expect(page.get_by_role("button", name="Ask Abu Prompt")).to_be_focused()


def test_external_repository_citations_render_safely(chat):
    submit(chat, "Does Clinical Guidance use Docker Compose?")
    repo_link = chat.get_by_role("log").get_by_role("link", name="GitHub: grounded-rag-ng217")
    expect(repo_link).to_have_attribute("href", "https://github.com/AlaaBadawii/grounded-rag-ng217")
    expect(repo_link).to_have_attribute("target", "_blank")
    rel = set((repo_link.get_attribute("rel") or "").split())
    assert {"noopener", "noreferrer"} <= rel
    assert repo_link.get_attribute("data-abu-cite") is None
