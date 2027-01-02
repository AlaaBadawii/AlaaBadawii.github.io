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
    expect(chat.get_by_role("log")).to_contain_text("outside what I can verify")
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
    assert "don't have verified" in text
    assert project_label in text
    assert "Clinical Guidance" not in text
    expect(bot.locator(".abu-cite")).to_have_count(0)


def test_clinical_deployment_flagged_as_unresolved(chat):
    submit(chat, "How is Clinical Guidance Q&A deployed?")
    bot = chat.locator(".bot")
    text = bot.inner_text()
    assert "don't have verified" in text
    assert "Clinical Guidance Q&A" in text
    assert "No live public URL" in text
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

    # Clicking an inline follow-up chip does not steal focus back to the textbox.
    chip = chat.get_by_role("log").get_by_role("button", name="How does Resume Assistant verify claims?")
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
    chat.get_by_role("log").get_by_role("button", name="What makes Quizey concurrency-safe?").click()
    expect(chat.locator(".bot")).to_have_count(2)
    preserved = page.evaluate("""() => ({
        user: document.querySelectorAll('#abu-msgs .user')[0] === window.__firstUser,
        bot: document.querySelectorAll('#abu-msgs .bot')[0] === window.__firstBot,
        cite: document.querySelectorAll('#abu-msgs .abu-cite')[0] === window.__firstCite,
    })""")
    assert preserved == {"user": True, "bot": True, "cite": True}


@pytest.mark.parametrize("page", [(667, 375), (375, 812), (320, 568)], indirect=True)
def test_long_answer_scroll_and_composer_on_short_viewports(chat):
    submit(chat, "How are you (Abu Prompt) architected?")
    answer = chat.locator(".bot")
    expect(answer).to_be_visible()
    log_el = chat.get_by_role("log")
    log = log_el.bounding_box()
    top = answer.bounding_box()["y"]
    assert top >= log["y"] - 1
    assert top < log["y"] + log["height"]
    expect(chat.get_by_role("textbox")).to_be_in_viewport()
    expect(chat.get_by_role("button", name="Ask", exact=True)).to_be_in_viewport()
    expect(chat.get_by_role("button", name="Reset conversation")).to_be_in_viewport()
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


def test_starter_chips_lead_recruiter_friendly_and_collapse_during_chat(chat):
    starter = chat.locator("#abu-starter")
    expect(starter).to_be_visible()
    labels = starter.locator(".abu-chip").all_inner_texts()
    assert labels[:3] == ["Projects overview", "Tech stack", "View résumé"]
    expect(chat.get_by_role("button", name="Reset conversation")).to_be_disabled()

    # Starter chip tray collapses once conversation begins, keeping follow-ups inline on latest turn only.
    starter.get_by_role("button", name="Projects overview").click()
    expect(starter).to_be_hidden()
    expect(chat.get_by_role("button", name="Reset conversation")).to_be_enabled()
    expect(chat.locator("#abu-msgs .abu-suggests:visible")).to_have_count(1)

    chat.locator("#abu-msgs .abu-suggests:visible button").first.click()
    expect(chat.locator(".bot")).to_have_count(2)
    expect(chat.locator("#abu-msgs .abu-suggests:visible")).to_have_count(1)


def test_session_context_followups_subject_switching_and_reset(chat, page):
    box = chat.get_by_role("textbox")

    # 1. Start on Quizey and verify contextual follow-up without repeating subject name.
    submit(chat, "What is Quizey?")
    expect(chat.locator("#abu-state-msg")).to_contain_text("Quizey")
    box.fill("What about testing?")
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(2)
    expect(chat.locator(".bot").nth(1)).to_contain_text("1,116")

    # 2. Explicit subject switch overrides Quizey context.
    box.fill("How is Clinical Guidance Q&A evaluated?")
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(3)
    expect(chat.locator("#abu-state-msg")).to_contain_text("Clinical Guidance Q&A")

    # 3. Contextual follow-up now resolves against Clinical Guidance Q&A.
    box.fill("What about citations?")
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(4)
    expect(chat.locator(".bot").nth(3)).to_contain_text("109/121 judged citations")

    # 4. Off-topic question does NOT inherit Clinical Guidance Q&A context.
    box.fill("What is the weather?")
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(5)
    off_topic = chat.locator(".bot").nth(4).inner_text()
    assert "outside what I can verify" in off_topic
    assert "Clinical Guidance" not in off_topic.split("\n")[0]

    # 5. Reset clears transcript, clears context, restores starter chips, and focuses input.
    chat.get_by_role("button", name="Reset conversation").click()
    expect(chat.locator(".bot")).to_have_count(0)
    expect(chat.locator(".user")).to_have_count(0)
    expect(chat.locator("#abu-starter")).to_be_visible()
    expect(chat.get_by_role("button", name="Reset conversation")).to_be_disabled()
    expect(box).to_be_focused()
    assert page.evaluate("() => window.__abuPrompt.getContext()") == {"subjectId": None, "topicId": None}

    # 6. Ambiguous term after reset requests clarification rather than reusing old Quizey context.
    box.fill("testing")
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(1)
    expect(chat.locator(".bot").first).to_contain_text("Quizey")
    expect(chat.locator(".bot").first).to_contain_text("Resume Assistant")


def test_reload_clears_conversation_and_no_browser_storage_persistence(chat, page):
    submit(chat, "What is Quizey?")
    assert page.evaluate("() => window.__abuPrompt.getContext().subjectId") == "quizey"
    storage = page.evaluate("() => ({ local: localStorage.length, session: sessionStorage.length })")
    assert storage == {"local": 0, "session": 0}

    page.reload()
    page.get_by_role("button", name="Ask Abu Prompt").click()
    reloaded_chat = page.get_by_role("dialog", name="Abu Prompt")
    expect(reloaded_chat.locator(".bot")).to_have_count(0)
    expect(reloaded_chat.locator("#abu-starter")).to_be_visible()
    assert page.evaluate("() => window.__abuPrompt.getContext()") == {"subjectId": None, "topicId": None}


def test_floating_and_contact_launchers_share_dialog_and_state(page):
    floating = page.locator("#abu-launcher")
    contact_launcher = page.locator("#contact [data-abu-open]")
    dialog = page.get_by_role("dialog", name="Abu Prompt")

    expect(floating).to_be_visible()
    expect(floating).to_have_attribute("aria-haspopup", "dialog")
    expect(floating).to_have_attribute("aria-controls", "abu-dialog")
    expect(floating).to_have_attribute("aria-expanded", "false")

    # Open via floating launcher, start a conversation, then dismiss with Escape.
    floating.click()
    expect(dialog).to_be_visible()
    expect(floating).to_have_attribute("aria-expanded", "true")
    expect(dialog.get_by_role("textbox")).to_be_focused()
    submit(dialog, "What is Quizey?")
    expect(dialog.locator(".bot")).to_contain_text("idempotency")

    page.keyboard.press("Escape")
    expect(dialog).to_have_count(0)
    expect(floating).to_have_attribute("aria-expanded", "false")
    expect(floating).to_be_focused()

    # Open via Contact launcher -> same dialog & conversation context remain intact.
    contact_launcher.click()
    expect(dialog).to_be_visible()
    expect(dialog.locator(".bot")).to_have_count(1)
    box = dialog.get_by_role("textbox")
    box.fill("What about testing?")
    box.press("Enter")
    expect(dialog.locator(".bot")).to_have_count(2)
    expect(dialog.locator(".bot").nth(1)).to_contain_text("1,116")

    # Dismiss via X -> focus returns to Contact launcher (the active opener).
    dialog.get_by_role("button", name="Close Abu Prompt").click()
    expect(dialog).to_have_count(0)
    expect(contact_launcher).to_be_focused()


@pytest.mark.parametrize("motion", ["reduce", "no-preference"])
def test_floating_launcher_dismissal_keyboard_and_handoff(page, motion):
    page.emulate_media(reduced_motion=motion)
    page.evaluate("window.scrollTo(0, 600)")
    pos = page.evaluate("scrollY")
    floating = page.locator("#abu-launcher")
    dialog = page.get_by_role("dialog", name="Abu Prompt")
    root = page.locator("html")

    # Keyboard open + dismissal via X, Escape, and outside backdrop click.
    for method in ["X", "Escape", "outside"]:
        floating.focus()
        page.keyboard.press("Enter")
        expect(dialog).to_be_visible()
        expect(dialog).to_have_css("opacity", "1")
        expect(dialog.get_by_role("textbox")).to_be_focused()
        expect(root).to_have_css("overflow", "hidden")
        expect(page.locator("body")).to_have_css("position", "fixed")
        if method == "X":
            dialog.get_by_role("button", name="Close Abu Prompt").click()
        elif method == "Escape":
            page.keyboard.press("Escape")
        else:
            page.mouse.click(5, 5)
        expect(dialog).to_have_count(0)
        expect(floating).to_be_focused()
        expect(root).not_to_have_css("overflow", "hidden")
        expect(page.locator("body")).not_to_have_css("position", "fixed")
        page.wait_for_function("y => Math.abs(scrollY - y) <= 1", arg=pos)

    # Dialog handoff from floating launcher restores focus to floating launcher.
    floating.click()
    dialog.get_by_role("button", name="Resume Assistant").click()
    dialog.get_by_role("button", name="Read case study").click()
    expect(dialog).to_have_count(0)
    case = page.get_by_role("dialog", name="Resume Assistant")
    expect(case).to_be_visible()
    case.get_by_role("button", name="Close").click()
    expect(floating).to_be_focused()


def test_floating_launcher_browser_history_behavior(page, site):
    page.get_by_role("link", name="Work", exact=True).click()
    expect(page).to_have_url(site + "#projects")
    length = page.evaluate("history.length")

    floating = page.locator("#abu-launcher")
    floating.click()
    dialog = page.get_by_role("dialog", name="Abu Prompt")
    expect(dialog).to_be_visible()
    assert page.evaluate("history.length") == length

    page.go_back()
    expect(page).to_have_url(site)
    expect(page.locator("dialog[open]")).to_have_count(0)
    expect(page.locator("html")).not_to_have_css("overflow", "hidden")
    expect(floating).to_have_attribute("aria-expanded", "false")
    expect(page.locator("#home")).to_be_focused()

    page.go_forward()
    expect(page).to_have_url(site + "#projects")
    expect(page.locator("dialog[open]")).to_have_count(0)


@pytest.mark.parametrize("page", [(320, 568), (375, 812), (768, 1024), (1366, 768), (1920, 1080)], indirect=True)
def test_floating_launcher_responsive_and_no_footer_overlap(page):
    floating = page.locator("#abu-launcher")
    expect(floating).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    box = floating.bounding_box()
    vp = page.viewport_size
    assert box["height"] >= 44
    assert box["x"] >= 0 and box["x"] + box["width"] <= vp["width"]
    assert box["y"] >= 0 and box["y"] + box["height"] <= vp["height"]
    assert floating.evaluate("""e => {
        const r = e.getBoundingClientRect();
        return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }""")

    # Scroll to page bottom and verify zero overlap with footer links and Contact launcher.
    page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
    lbox = floating.bounding_box()
    for selector in [".footer-end", ".footer-end a", "#contact [data-abu-open]"]:
        target = page.locator(selector)
        expect(target).to_be_visible()
        tbox = target.bounding_box()
        overlaps = not (
            lbox["x"] + lbox["width"] <= tbox["x"]
            or tbox["x"] + tbox["width"] <= lbox["x"]
            or lbox["y"] + lbox["height"] <= tbox["y"]
            or tbox["y"] + tbox["height"] <= lbox["y"]
        )
        assert not overlaps, f"Floating launcher overlaps {selector} at {vp}: launcher={lbox}, target={tbox}"


def test_self_referential_dialog_flow_and_context_switching(chat):
    box = chat.get_by_role("textbox")

    submit(chat, "What is Quizey?")
    expect(chat.locator("#abu-state-msg")).to_contain_text("Quizey")

    box.fill("How you work?")
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(2)
    expect(chat.locator(".bot").nth(1)).to_contain_text("not an LLM-powered chatbot")
    expect(chat.locator("#abu-state-msg")).to_contain_text("Abu Prompt")

    box.fill("Do you save my messages?")
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(3)
    expect(chat.locator(".bot").nth(2)).to_contain_text("not saved")
    expect(chat.locator(".bot").nth(2)).to_contain_text("localStorage")

    box.fill("Can you explain Clinical Guidance Q&A evaluation?")
    box.press("Enter")
    expect(chat.locator(".bot")).to_have_count(4)
    expect(chat.locator(".bot").nth(3)).to_contain_text("Precision@1")
    expect(chat.locator("#abu-state-msg")).to_contain_text("Clinical Guidance Q&A")


@pytest.mark.parametrize(
    "page",
    [(320, 568), (375, 667), (375, 812), (390, 844), (768, 1024), (1366, 768), (1920, 1080)],
    indirect=True,
)
def test_floating_launcher_fixed_bottom_right_on_load_and_scroll(page):
    floating = page.locator("#abu-launcher")
    expect(floating).to_be_visible()

    def measure():
        return floating.evaluate("""e => {
            const r = e.getBoundingClientRect();
            const cs = getComputedStyle(e);
            const ancestors = [];
            let cur = e.parentElement;
            while (cur) {
                const acs = getComputedStyle(cur);
                if (acs.transform !== 'none' || acs.perspective !== 'none' || acs.filter !== 'none') {
                    ancestors.push(cur.tagName);
                }
                cur = cur.parentElement;
            }
            return {
                parentTag: e.parentElement ? e.parentElement.tagName : null,
                insidePage: Boolean(e.closest('.page')),
                insideHero: Boolean(e.closest('.hero')),
                transformedAncestors: ancestors,
                position: cs.position,
                transform: cs.transform,
                inlineShift: e.style.getPropertyValue('--abu-launcher-shift'),
                cssRight: parseFloat(cs.right),
                cssBottom: parseFloat(cs.bottom),
                rightOffset: window.innerWidth - r.right,
                bottomOffset: window.innerHeight - r.bottom,
                height: r.height,
                hittable: e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
            };
        }""")

    # Before scrolling (initial page load at scrollY = 0)
    initial = measure()
    assert initial["parentTag"] == "BODY"
    assert initial["insidePage"] is False
    assert initial["insideHero"] is False
    assert initial["transformedAncestors"] == []
    assert initial["position"] == "fixed"
    assert initial["transform"] == "none"
    assert initial["inlineShift"] == ""
    assert initial["height"] >= 44
    assert initial["hittable"] is True
    assert abs(initial["rightOffset"] - initial["cssRight"]) <= 1.5
    assert abs(initial["bottomOffset"] - initial["cssBottom"]) <= 1.5

    # During and after scrolling (mid-page, bottom, and back to top)
    max_scroll = page.evaluate("document.documentElement.scrollHeight - window.innerHeight")
    for target_y in [round(max_scroll * 0.25), round(max_scroll * 0.6), max_scroll, 0]:
        page.evaluate("y => window.scrollTo(0, y)", target_y)
        after = measure()
        assert after["transform"] == "none"
        assert after["inlineShift"] == ""
        assert abs(after["rightOffset"] - initial["rightOffset"]) <= 1.5
        assert abs(after["bottomOffset"] - initial["bottomOffset"]) <= 1.5
        assert abs(after["rightOffset"] - after["cssRight"]) <= 1.5
        assert abs(after["bottomOffset"] - after["cssBottom"]) <= 1.5


def test_floating_launcher_stays_bottom_right_across_resizes(page):
    floating = page.locator("#abu-launcher")
    for width, height in [(1366, 768), (768, 1024), (375, 812), (667, 375), (320, 568)]:
        page.set_viewport_size({"width": width, "height": height})
        metrics = floating.evaluate("""e => {
            const r = e.getBoundingClientRect();
            const cs = getComputedStyle(e);
            return {
                position: cs.position,
                transform: cs.transform,
                cssRight: parseFloat(cs.right),
                cssBottom: parseFloat(cs.bottom),
                rightOffset: window.innerWidth - r.right,
                bottomOffset: window.innerHeight - r.bottom,
            };
        }""")
        assert metrics["position"] == "fixed"
        assert metrics["transform"] == "none"
        assert abs(metrics["rightOffset"] - metrics["cssRight"]) <= 1.5
        assert abs(metrics["bottomOffset"] - metrics["cssBottom"]) <= 1.5
