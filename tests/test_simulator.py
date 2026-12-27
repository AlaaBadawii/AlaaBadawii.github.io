import re

import pytest
from playwright.sync_api import expect


@pytest.mark.parametrize("page", [(1366, 768), (375, 812)], indirect=True)
def test_simulator_run(page):
    mobile = page.viewport_size["width"] == 375
    dialog = page.get_by_role("dialog")
    trigger = page.get_by_role("button", name="Try the decision simulator")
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
    press("Back to intro")
    press("Start simulator")
    if mobile:
        for control in dialog.locator(".close, .sim-option, .sim-nav button").all():
            assert control.bounding_box()["height"] >= 44
    press("Cache completed responses")
    expect(feedback).to_contain_text("I’d make a different call")
    reopen()
    expect(feedback).to_contain_text("I’d make a different call")
    press("Next")
    reopen()
    expect(progress).to_contain_text("2 of 7")
    press("Previous")
    expect(feedback).to_be_visible()
    press("Back to intro")
    press("Resume simulator")
    expect(feedback).to_be_visible()
    press("Back to intro")
    press("Start over")
    expect(feedback).to_have_count(0)

    # Identify decisions by meaning, independent of A/B/C ordering.
    choices = ["Reserve the request key", "Return a temporary service error", None,
               "Use lexical search with a clinical synonym list", "fixed benchmark",
               "persist a unique publish intent", "Reject the draft"]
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
    press("Check each cited quote and page")
    for _ in range(4):
        press("Next")
    press("See results")
    expect(metrics).to_contain_text("6 correct")
    expect(metrics).not_to_contain_text("unanswered")
    press("Run again")
    expect(progress).to_contain_text("1 of 7")
    expect(dialog.get_by_role("button", pressed=True)).to_have_count(0)
    expect(dialog.get_by_role("button", name=re.compile("Previous"))).to_be_disabled()


@pytest.mark.parametrize("phase", ["intro", "scenario", "results"])
def test_simulator_x_dismissal(page, phase):
    trigger = page.get_by_role("button", name="Try the decision simulator")
    trigger.click()
    dialog = page.get_by_role("dialog", name="Engineering decision simulator.")
    if phase != "intro":
        dialog.get_by_role("button", name="Start simulator").click()
        dialog.get_by_role("button", name="Reserve the request key").click()
    if phase == "results":
        for _ in range(6):
            dialog.get_by_role("button", name="Next").click()
        dialog.get_by_role("button", name="See results").click()
    checkpoint = {
        "intro": dialog.get_by_role("button", name="Start simulator"),
        "scenario": dialog.get_by_role("region", name="✓ Sound decision"),
        "results": dialog.locator(".sim-summary-score"),
    }[phase]
    expect(checkpoint).to_be_visible()
    dialog.get_by_role("button", name="Close engineering decision simulator").click()
    expect(page.locator("dialog[open]")).to_have_count(0)
    expect(trigger).to_be_focused()
    expect(page.locator("body")).not_to_have_css("position", "fixed")
    trigger.click()
    expect(checkpoint).to_be_visible()
    if phase == "results":
        expect(checkpoint).to_have_text("1 / 7")


def test_simulator_answer_distribution(page):
    page.get_by_role("button", name="Try the decision simulator").click()
    dialog = page.get_by_role("dialog", name="Engineering decision simulator.")
    dialog.get_by_role("button", name="Start simulator").click()
    options = dialog.get_by_role("group", name="Decision options").get_by_role("button")
    positions = []
    for number, choice in enumerate([
        "Reserve the request key", "Return a temporary service error", "Check each cited quote and page",
        "Combine dense and lexical rankings", "fixed benchmark", "persist a unique publish intent",
        "Reject the draft",
    ], 1):
        expect(options).to_have_count(3)
        expect(dialog.locator(".sim-option.correct")).to_have_count(0)
        answer = dialog.get_by_role("button", name=choice)
        answer.click()
        expect(answer).to_have_class("sim-option correct")
        expect(answer).to_have_attribute("aria-pressed", "true")
        positions.append(int(answer.get_attribute("data-index")))
        dialog.get_by_role("button", name="See results" if number == 7 else "Next").click()
    assert sorted(positions.count(position) for position in range(3)) == [2, 2, 3]
    expect(dialog.locator(".sim-summary-score")).to_have_text("7 / 7")
