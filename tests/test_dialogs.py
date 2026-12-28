import re

import pytest
from playwright.sync_api import expect

DIALOGS = ["quizey", "clinical", "resume-case", "note-submission",
           "note-failclosed", "note-ai-context", "resume-dialog", "abu-dialog", "simulator-dialog"]


def opener(page, dialog_id):
    if dialog_id == "abu-dialog":
        return page.get_by_role("button", name="Ask Abu Prompt")
    if dialog_id == "resume-dialog":
        return page.locator('#contact [data-dialog="resume-dialog"]')
    return page.locator(f'[data-dialog="{dialog_id}"]')


def close_button(dialog):
    return dialog.get_by_role("button", name=re.compile("^Close"))


@pytest.mark.parametrize("dialog_id", DIALOGS)
@pytest.mark.parametrize("motion", ["reduce", "no-preference"])
def test_dialog_lifecycle(page, dialog_id, motion):
    page.emulate_media(reduced_motion=motion)
    trigger = opener(page, dialog_id)
    trigger.evaluate("e => e.scrollIntoView({block:'center', behavior:'instant'})")
    position = page.evaluate("scrollY")
    assert position > 0
    dialog = page.get_by_role("dialog")
    root = page.locator("html")
    for method in ["X", "Escape", "outside", "X"]:
        trigger.click()
        expect(dialog).to_have_id(dialog_id)
        expect(dialog).to_have_css("opacity", "1")
        assert dialog.evaluate("e => e.matches(':modal')")
        if motion == "reduce":
            expect(dialog).to_have_css("transition-duration", "0s")
        else:
            assert dialog.evaluate("e => getComputedStyle(e).transitionDuration") != "0s"
        close = close_button(dialog)
        initial = dialog.get_by_role("textbox") if dialog_id == "abu-dialog" else close
        expect(initial).to_be_focused()
        expect(root).to_have_css("overflow", "hidden")
        expect(page.locator("body")).to_have_css("position", "fixed")
        if method == "X":
            close.click()
        elif method == "Escape":
            page.keyboard.press("Escape")
        else:
            assert dialog.bounding_box()["x"] > 5
            page.mouse.click(5, 5)
        expect(dialog).to_have_count(0)
        expect(page.locator("dialog[open]")).to_have_count(0)
        expect(trigger).to_be_focused()
        expect(root).not_to_have_css("overflow", "hidden")
        expect(page.locator("body")).not_to_have_css("position", "fixed")
        page.wait_for_function("y => Math.abs(scrollY-y) <= 1", arg=position)


def test_simulator_keyboard(page):
    trigger = opener(page, "simulator-dialog")
    trigger.focus()
    page.keyboard.press("Enter")
    dialog = page.get_by_role("dialog")
    close = close_button(dialog)
    expect(close).to_be_focused()
    page.keyboard.press("Tab")
    expect(dialog.get_by_role("button", name="Start simulator")).to_be_focused()
    page.keyboard.press("Space")
    expect(dialog.locator(".sim-situation")).to_be_focused()
    page.keyboard.press("Tab")
    expect(dialog.get_by_role("group").get_by_role("button").first).to_be_focused()
    page.keyboard.press("Enter")
    expect(dialog.locator(".sim-feedback")).to_be_focused()
    expect(dialog.get_by_role("button", pressed=True)).to_have_count(1)
    page.keyboard.press("Tab")
    expect(dialog.get_by_role("button", name="Next")).to_be_focused()
    page.keyboard.press("Enter")
    expect(dialog.locator(".sim-situation")).to_be_focused()
    expect(dialog.locator(".sim-progress-label")).to_have_text("Scenario 2 of 7")
    page.keyboard.press("Escape")
    expect(trigger).to_be_focused()
