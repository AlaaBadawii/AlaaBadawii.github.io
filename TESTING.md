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
Most tests request reduced motion. The seven-dialog matrix runs with both
motion preferences. Touch input is emulated in Chromium.

## Expected failures

Each entry in `tests/test_defects.py` raises a dedicated exception only for
the named symptom. Ordinary assertion errors, fixture failures and Playwright
timeouts fail the run. An unexpected pass also fails the run. When a fix
lands, remove its marker and keep the behavior check.

| ID | Required behavior |
| --- | --- |
| QA-01 | Provide a visible link to the exact official Drive résumé URL. Only the href is checked offline. |
| QA-02 | A Quizey deployment question gets a scoped answer or an explicit unknown response. |
| QA-03 | Keyboard submission retains input focus after the reply. |
| QA-04 | Going back from Work with Quizey open must not leave that dialog active on the home URL. |
| QA-05 | A long architecture answer starts in view on mobile. |
| QA-06 | The GitHub mark fits its contact icon without wrapping. |

QA-04 checks the shared invariant. Whether Back should dismiss the dialog
and stay at Work or navigate home immediately remains a product decision.
Use `python3 -m pytest tests/test_defects.py --runxfail` to see the underlying
failures while investigating a fix.
