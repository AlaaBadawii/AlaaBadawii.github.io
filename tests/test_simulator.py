import re

import pytest
from playwright.sync_api import expect


@pytest.mark.parametrize("page", [(1366, 768), (375, 812)], indirect=True)
def test_simulator_run(page):
    mobile = page.viewport_size["width"] == 375
    dialog = page.get_by_role("dialog")
    trigger = page.get_by_role("button", name="Try my engineering")
    progress = dialog.locator(".sim-progress-label")
    feedback = dialog.locator(".sim-feedback")

    def activate(control):
        if mobile:
            control.tap()
        else:
            control.click()

    def press(name):
        activate(dialog.get_by_role("button", name=name))

    def reopen():
        press("Close engineering")
        expect(dialog).to_have_count(0)
        expect(trigger).to_be_focused()
        activate(trigger)
        expect(dialog).to_be_visible()

    activate(trigger)
    expect(dialog.get_by_role("button", name="Start simulator")).to_be_visible()
    reopen()
    press("Start simulator")
    reopen()
    expect(progress).to_contain_text("1 of 7")
    press("Exit")
    press("Start simulator")
    press("Disable the submit")
    expect(feedback).to_contain_text("Not the call")
    reopen()
    expect(feedback).to_contain_text("Not the call")
    press("Next")
    reopen()
    expect(progress).to_contain_text("2 of 7")
    press("Previous")
    expect(feedback).to_be_visible()
    press("Exit")
    press("Resume simulator")
    expect(feedback).to_be_visible()
    press("Exit")
    press("Start over")
    expect(feedback).to_have_count(0)

    # Identify decisions by meaning, independent of A/B/C ordering.
    choices = ["database-backed idempotency", "Fail closed", None,
               "Switch entirely", "fixed benchmark", "per-workflow SQLite lock",
               "Reject the claim"]
    for number, choice in enumerate(choices, 1):
        expect(progress).to_contain_text(f"{number} of 7")
        if choice:
            press(choice)
            expect(feedback).to_be_visible()
        press("See results" if number == 7 else "Next")
    reopen()
    metrics = dialog.locator(".sim-summary-metrics")
    for result in ["5 correct", "1 incorrect", "1 unanswered"]:
        expect(metrics).to_contain_text(result)
    press("Review answers")
    expect(progress).to_contain_text("3 of 7")
    press("citation-validation gate")
    for _ in range(4):
        press("Next")
    press("See results")
    expect(metrics).to_contain_text("6 correct")
    expect(metrics).not_to_contain_text("unanswered")
    press("Run again")
    expect(progress).to_contain_text("1 of 7")
    expect(dialog.get_by_role("button", pressed=True)).to_have_count(0)
    expect(dialog.get_by_role("button", name=re.compile("Previous"))).to_be_disabled()
