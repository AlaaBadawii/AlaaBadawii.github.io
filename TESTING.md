# Portfolio browser tests

Run from the repository root with Python 3.10+ and a Chromium installation.
For a new development environment, set up once with network access.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium
```

Run the complete suite with one command.

```sh
python3 -m pytest -q -rx --tb=short
```

By default Playwright uses its bundled browser revision. To reuse an existing
compatible executable, set `TEST_CHROMIUM` to its absolute path. The Mission 02
machine already had headless Chromium 1255 available. The equivalent local
setup for that machine is:

```sh
export TEST_CHROMIUM="$HOME/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
```

The suite serves the checkout on an ephemeral loopback port, shares one
headless browser and creates a fresh context per test. It shuts down both
the browser and server automatically. External page requests are blocked
and reported, along with HTTP errors and uncaught page exceptions.
No external services or production build are required during testing.

## Reference captures

```sh
python3 -m pytest -q tests/test_pages.py -k layout --capture-references
```

This replaces the four ignored full-page PNGs in `test-artifacts/references/`
named `home-WIDTHxHEIGHT.png`. Preserve a copy outside the checkout before
regenerating if you need to compare against a previous revision. Mission 02
captures use the unchanged application at `a2fa0e4`.

Review the portrait, collage, text and project placement at 375×812,
768×1024, 1366×768 and 1920×1080. Automated checks also exercise 320×568,
667×375 and 821×1024. They check geometry, hit targets, image decoding,
fonts and access to scrollable controls. They do not compare exact pixels.
Most tests request reduced motion. The dialog lifecycle matrix runs with both
motion preferences. Touch input is emulated in Chromium.

## Resolved defects

QA-02, QA-03, QA-04 and QA-05 are all covered by passing regression tests in
`tests/test_defects.py`, `tests/test_abu.py` and `tests/test_history.py` with
no expected failures remaining.

| ID | Verified behavior |
| --- | --- |
| QA-02 | Project-scoped deployment and cross-project questions never bleed into Clinical Guidance and return a scoped unknown when evidence is unavailable. |
| QA-03 | Keyboard submission delivers immediately and retains input focus without stealing focus from intentional navigation. |
| QA-04 | Dialogs add no history entries; Back and Forward dismiss them and follow the destination URL. |
| QA-05 | Long answers start in view on mobile and short landscape viewports while keeping remaining content scrollable and the composer usable. |
