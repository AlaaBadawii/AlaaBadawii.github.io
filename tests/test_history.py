import pytest
from playwright.sync_api import expect

from .test_dialogs import DIALOGS, opener


def destination(page, site, section=""):
    expect(page).to_have_url(site + ("#" + section if section else ""))
    expect(page.locator("dialog[open]")).to_have_count(0)
    expect(page.locator("html")).not_to_have_css("overflow", "hidden")
    expect(page.locator("body")).not_to_have_css("position", "fixed")
    target = page.locator("#" + (section or "home"))
    expect(target).to_be_focused()
    expect(target).to_be_in_viewport()
    page.wait_for_function("""id => Math.abs(id ?
        document.getElementById(id).getBoundingClientRect().top : scrollY) <= 1""",
        arg=section, timeout=5000)


@pytest.mark.parametrize("dialog_id", DIALOGS)
@pytest.mark.parametrize("page", [(1366, 768), (375, 812)], indirect=True)
def test_modal_back(page, site, dialog_id):
    page.get_by_role("link", name="Work", exact=True).click()
    destination(page, site, "projects")
    length = page.evaluate("history.length")
    trigger = opener(page, dialog_id)
    trigger.click()
    dialog = page.get_by_role("dialog")
    expect(dialog).to_have_id(dialog_id)
    assert page.evaluate("history.length") == length
    if dialog_id == "simulator-dialog":
        dialog.get_by_role("button", name="Start simulator").click()
        dialog.get_by_role("button", name="Cache completed responses").click()
        expect(dialog.locator(".sim-feedback")).to_contain_text("I’d make a different call")
    page.go_back()
    destination(page, site)
    page.go_forward()
    destination(page, site, "projects")
    page.go_back()
    destination(page, site)
    page.emulate_media(reduced_motion="no-preference")
    trigger.click()
    expect(dialog).to_have_css("opacity", "1")
    expect(dialog).to_have_id(dialog_id)
    if dialog_id == "simulator-dialog":
        expect(dialog.locator(".sim-feedback")).to_contain_text("I’d make a different call")
    page.go_forward()
    destination(page, site, "projects")


def test_direct_hash(page, site):
    page.goto(site + "#about")
    destination(page, site, "about")
    opener(page, "quizey").click()
    page.evaluate("location.hash = 'projects'")
    destination(page, site, "projects")
    page.go_back()
    destination(page, site, "about")


def test_history_during_open(page, site):
    page.get_by_role("link", name="Work", exact=True).click()
    page.emulate_media(reduced_motion="no-preference")
    opener(page, "quizey").evaluate("""button => {
        button.click();
        history.back();
    }""")
    destination(page, site)


def test_rapid_traversal_during_close(page, site):
    page.get_by_role("link", name="Work", exact=True).click()
    page.emulate_media(reduced_motion="no-preference")
    opener(page, "quizey").click()
    dialog = page.get_by_role("dialog")
    expect(dialog).to_have_css("opacity", "1")
    page.evaluate("""() => {
        addEventListener('popstate', () => {
            window.wasClosing = !!document.querySelector('dialog[open].is-closing');
            history.forward();
        }, {once: true});
        document.querySelector('dialog[open] .close').click();
        history.back();
    }""")
    destination(page, site, "projects")
    assert page.evaluate("window.wasClosing")


def test_back_supersedes_citation(page, site):
    page.get_by_role("link", name="Work", exact=True).click()
    page.emulate_media(reduced_motion="no-preference")
    opener(page, "abu-dialog").click()
    chat = page.get_by_role("dialog")
    chat.get_by_role("button", name="Clinical Guidance Q&A").click()
    chat.get_by_role("link", name="Clinical Guidance").evaluate("""link => {
        link.click();
        history.back();
    }""")
    destination(page, site)
    page.go_forward()
    destination(page, site, "projects")


def test_history_skips_opener_focus(page, site):
    page.get_by_role("link", name="Work", exact=True).click()
    trigger = opener(page, "quizey")
    trigger.click()
    trigger.evaluate("e => e.addEventListener('focus', () => window.refocused = true)")
    page.go_back()
    destination(page, site)
    assert not page.evaluate("window.refocused")


def test_back_during_dialog_handoff(page, site):
    page.get_by_role("link", name="Work", exact=True).click()
    page.emulate_media(reduced_motion="no-preference")
    opener(page, "abu-dialog").click()
    chat = page.get_by_role("dialog", name="Abu Prompt")
    chat.get_by_role("button", name="Resume Assistant").click()
    chat.get_by_role("button", name="Read case study").evaluate("""button => {
        button.click();
        window.openCount = document.querySelectorAll('dialog[open]').length;
        history.back();
    }""")
    assert page.evaluate("window.openCount") == 2
    destination(page, site)


def test_back_leaves_portfolio(page, site):
    page.goto(site + "journal.html")
    page.goto(site)
    opener(page, "quizey").click()
    page.go_back()
    expect(page).to_have_url(site + "journal.html")
    page.go_forward()
    expect(page).to_have_url(site)
    expect(page.locator("dialog[open]")).to_have_count(0)
