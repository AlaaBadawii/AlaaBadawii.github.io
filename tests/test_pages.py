from pathlib import Path

import pytest
from playwright.sync_api import expect

PRIMARY = [(375, 812), (768, 1024), (1366, 768), (1920, 1080)]
EXTRA = [(320, 568), (667, 375), (821, 1024)]


def test_navigation(page, site):
    expect(page.get_by_role("heading", level=1)).to_contain_text("Badawii")
    expect(page.locator(".tagline")).to_have_text("I build reliable software and AI systems with people in mind.")
    expect(page.locator(".tagline span")).to_have_count(2)
    expect(page.get_by_role("heading", name="Case studies.", exact=True)).to_be_visible()
    for section in ["home", "about", "projects", "journey", "journal", "contact"]:
        expect(page.locator("#" + section)).to_be_visible()
    for name, destination in [
        ("About", "about"), ("Work", "projects"), ("Quizey", "quizey-project"),
        ("Clinical Guidance", "clinical-project"), ("Resume Assistant", "resume-project"),
        ("Contact", "contact"), ("Back to top", "home"),
    ]:
        page.get_by_role("link", name=name).click()
        expect(page).to_have_url(site + "#" + destination)
        target = page.locator("#" + destination)
        expect(target).to_be_focused()
        expect(target).to_be_in_viewport()
    assert page.evaluate("scrollY") == 0


@pytest.mark.parametrize("page", PRIMARY + EXTRA, indirect=True)
def test_layout(page, request):
    size = page.viewport_size
    width, height = size["width"], size["height"]
    # Include lazy assets hidden by a breakpoint, without changing layout.
    page.evaluate("""() => Promise.all([...document.images].map(i => {
        i.loading = 'eager';
        return i.decode();
    }))""")
    assert page.evaluate("""() => ['Fraunces','DM Sans','Lora'].every(name =>
        [...document.fonts].some(f => f.family.replaceAll('"','') === name && f.status === 'loaded'))""")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    nav = page.get_by_role("navigation").bounding_box()
    title = page.get_by_role("heading", level=1).bounding_box()
    assert nav["y"] + nav["height"] <= title["y"] or nav["x"] >= title["x"] + title["width"]
    for control in page.locator("nav a, .project, main button, .notes-archive, footer a, footer button").all():
        control.click(trial=True)
        assert control.evaluate("""e => {
            const r = e.getBoundingClientRect();
            return r.left >= 0 && r.right <= innerWidth &&
                e.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
        }""")
    page.get_by_role("link", name="Back to top").click()
    if (width, height) in PRIMARY and request.config.getoption("--capture-references"):
        folder = Path("test-artifacts/references")
        folder.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=folder / f"home-{width}x{height}.png", full_page=True)

    # Exercise the last controls in the longest dialogs, including short landscape.
    for trigger, last in [
        ("Ask Abu Prompt", ".abu-send"),
        ("Try the decision simulator", '[data-action="next"]'),
        ("Read case study", ".detail-link"),
    ]:
        page.get_by_role("button", name=trigger).first.click()
        dialog = page.get_by_role("dialog")
        if trigger == "Try the decision simulator":
            dialog.get_by_role("button", name="Start simulator").click()
        dialog.locator(last).click(trial=True)
        expect(dialog.locator(last)).to_be_in_viewport()
        assert dialog.evaluate("e => e.scrollWidth <= e.clientWidth")
        dialog.locator(".close").click()
        expect(dialog).to_have_count(0)


def test_engineering_notes(page):
    notes = page.get_by_role("region", name="Engineering notes.")
    expect(page.locator("#journey + #journal")).to_have_count(1)
    expect(page.locator("main:has(> #journal:last-child) + #contact")).to_have_count(1)
    for title in ["The submission that arrived twice", "Choosing to fail closed",
                  "How much should the model see?"]:
        expect(notes.get_by_role("heading", name=title)).to_be_visible()
    expect(notes.locator("article")).to_have_count(3)
    expect(notes.get_by_role("heading", name="One submission or two?")).to_be_visible()
    expect(notes.locator(".notes-invitation p")).to_have_text(
        "A request times out. The student tries again. Choose how the API should respond.")
    expect(notes.get_by_role("button", name="Try the decision simulator", exact=True)).to_be_visible()
    expect(page.locator('[data-dialog="simulator-dialog"]')).to_have_count(1)
    expect(page.locator('a[href="journal.html"]')).to_have_count(1)
    expect(page.locator("#projects .work-moon")).to_have_count(0)
    expect(page.locator("#projects .project-row strong")).to_have_count(0)
    expect(page.locator("#quizey-project .row-copy p")).to_have_text(
        "An AI-first assessment and training platform in development, designed to identify skill gaps, guide personalized learning and measure progress.")
    expect(page.locator("#clinical-project .row-copy p")).to_have_text(
        "A clinical knowledge assistant designed to turn complex medical guidelines into clear, evidence-backed answers that users can verify against original sources.")
    expect(page.locator("#resume-project .row-copy p")).to_have_text(
        "An AI-powered job application workflow evolving into a reusable, model-agnostic skill for assessing role fit and creating tailored résumés grounded in real experience.")
    expect(page.locator("#resume-case p").last).to_have_text("The core implementation runs locally and remains private.")


def test_journal(page, site):
    page.get_by_role("region", name="Engineering notes.").get_by_role("link", name="engineering log").click()
    expect(page).to_have_url(site + "journal.html")
    for label, count in [("AI & RAG", 3), ("Backend", 2), ("Reliability", 3),
                         ("Learning", 2), ("All", 7)]:
        selected = page.get_by_role("button", name=label, exact=True)
        selected.click()
        expect(selected).to_have_attribute("aria-pressed", "true")
        expect(page.get_by_role("button", pressed=True)).to_have_count(1)
        expect(page.get_by_role("article")).to_have_count(count)
        expect(page.locator("#log-count")).to_contain_text(f"{count} of 7")
    page.get_by_role("link", name="Back to portfolio").first.click()
    expect(page).to_have_url(site + "index.html")
    expect(page.get_by_role("navigation")).to_be_visible()


def test_resume(browser, site):
    destination = "https://drive.google.com/file/d/1C2etq_0Jk8wjoNWc31iCLsB6aU7xdXe0/view?usp=drive_link"
    with browser.new_context(java_script_enabled=False) as context:
        context.route(destination, lambda route: route.fulfill(body="Résumé test destination"))
        page = context.new_page()
        assert page.goto(site).ok
        for landmark in [page.get_by_role("navigation", name="Main navigation"), page.locator("#contact")]:
            link = landmark.get_by_role("link", name="Résumé (opens in a new tab)", exact=True)
            expect(link).to_have_attribute("href", destination)
            expect(link).to_have_attribute("target", "_blank")
            assert {"noopener", "noreferrer"} <= set(link.get_attribute("rel").split())
            with page.expect_popup() as popup:
                link.click()
            expect(popup.value).to_have_url(destination)
            popup.value.close()


def test_github_mark(page):
    mark = page.get_by_role("link", name="GitHub").locator(".contact-icon")
    expect(mark).to_be_visible()
    assert mark.evaluate("""e => e.scrollHeight <= e.clientHeight + 1 &&
                                e.scrollWidth <= e.clientWidth + 1""")
