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


def test_resume(page, browser, site):
    pdf_path = "assets/Alaa_Badawii_Software_AI_Engineer.pdf"
    pdf_url = site + pdf_path
    expected_bytes = Path(pdf_path).read_bytes()
    assert expected_bytes.startswith(b"%PDF-")
    expect(page.locator('a[href*="drive.google.com"]')).to_have_count(0)

    response = page.request.get(pdf_url)
    assert response.ok
    assert "pdf" in response.headers.get("content-type", "").lower()
    assert "attachment" not in response.headers.get("content-disposition", "").lower()
    assert response.body() == expected_bytes

    # With JS enabled, both main nav and Contact triggers open the shared dialog.
    for index, landmark in enumerate([
        page.get_by_role("navigation", name="Main navigation"),
        page.locator("#contact"),
    ]):
        trigger = landmark.get_by_role("link", name="Résumé")
        expect(trigger).to_have_attribute("href", pdf_path)
        trigger.click()
        dialog = page.get_by_role("dialog", name="Résumé")
        expect(dialog).to_be_visible()

        preview = dialog.get_by_role("link", name="Preview PDF (opens in a new tab)", exact=True)
        expect(preview).to_have_attribute("href", pdf_path)
        expect(preview).to_have_attribute("target", "_blank")
        assert preview.get_attribute("download") is None
        assert {"noopener", "noreferrer"} <= set(preview.get_attribute("rel").split())

        download_link = dialog.get_by_role("link", name="Download PDF")
        expect(download_link).to_have_attribute("href", pdf_path)
        expect(download_link).to_have_attribute("download", "Alaa_Badawii_Software_AI_Engineer_Resume.pdf")

        if index == 0:
            # Verify Preview PDF opens a new tab requesting the local PDF inline.
            with page.expect_popup() as popup_info, page.context.expect_event(
                "response", lambda r: r.url == pdf_url
            ) as preview_resp:
                preview.click()
            assert preview_resp.value.ok
            assert "pdf" in preview_resp.value.headers.get("content-type", "").lower()
            popup_info.value.close()

            # Verify Download PDF triggers an actual download of the exact PDF bytes.
            with page.expect_download() as download_info:
                download_link.click()
            download = download_info.value
            assert download.suggested_filename == "Alaa_Badawii_Software_AI_Engineer_Resume.pdf"
            downloaded_path = download.path()
            assert downloaded_path is not None
            assert Path(downloaded_path).read_bytes() == expected_bytes

        page.keyboard.press("Escape")
        expect(dialog).to_have_count(0)
        expect(trigger).to_be_focused()

    # With JS disabled, both triggers provide direct access to the local PDF.
    with browser.new_context(java_script_enabled=False) as context:
        nojs_page = context.new_page()
        assert nojs_page.goto(site).ok
        for landmark in [
            nojs_page.get_by_role("navigation", name="Main navigation"),
            nojs_page.locator("#contact"),
        ]:
            link = landmark.get_by_role("link", name="Résumé")
            expect(link).to_have_attribute("href", pdf_path)
            expect(link).to_have_attribute("target", "_blank")
            assert {"noopener", "noreferrer"} <= set(link.get_attribute("rel").split())
            with nojs_page.expect_popup() as popup_info, context.expect_event(
                "response", lambda r: r.url == pdf_url
            ) as nojs_resp:
                link.click()
            assert nojs_resp.value.ok
            assert "pdf" in nojs_resp.value.headers.get("content-type", "").lower()
            popup_info.value.close()


@pytest.mark.parametrize("page", [(320, 568), (375, 812)], indirect=True)
def test_mobile_case_studies_illustrations_centered(page):
    for project_id in ["quizey-project", "clinical-project", "resume-project"]:
        row = page.locator(f"#{project_id}").bounding_box()
        art = page.locator(f"#{project_id} .project-art").bounding_box()
        title = page.locator(f"#{project_id} h3").bounding_box()
        assert abs((art["x"] + art["width"] / 2) - (row["x"] + row["width"] / 2)) <= 1.5
        assert abs(title["x"] - row["x"]) <= 1.5


def test_github_mark(page):
    mark = page.get_by_role("link", name="GitHub").locator(".contact-icon")
    expect(mark).to_be_visible()
    assert mark.evaluate("""e => e.scrollHeight <= e.clientHeight + 1 &&
                                e.scrollWidth <= e.clientWidth + 1""")


@pytest.mark.parametrize("page", [(1280, 720), (1280, 800), (1366, 768), (1920, 1080)], indirect=True)
def test_desktop_hero_wave_and_work_balance(page):
    metrics = page.evaluate("""() => {
        const hero = document.querySelector('.hero').getBoundingClientRect();
        const waves = document.querySelector('.waves').getBoundingClientRect();
        const work = document.querySelector('.work').getBoundingClientRect();
        const projects = [...document.querySelectorAll('.hero .project')].map(p => {
            const r = p.getBoundingClientRect();
            return { right: r.right, bottom: r.bottom, overflowX: p.scrollWidth > p.clientWidth + 1 };
        });
        return {
            innerH: window.innerHeight,
            heroBottom: hero.bottom,
            wavesBottom: waves.bottom,
            workBottom: work.bottom,
            workGap: hero.bottom - work.bottom,
            projects,
        };
    }""")
    # Hero fills 100svh on standard 16:9 / 16:10 desktop viewports, eliminating the bottom cream strip.
    assert abs(metrics["heroBottom"] - metrics["innerH"]) <= 1.5
    # Wave artwork bleeds flush to the bottom boundary of the hero.
    assert metrics["wavesBottom"] >= metrics["heroBottom"] - 1
    # Selected Work sits cleanly inside the hero with balanced bottom spacing (~3-7% of hero height).
    assert 0.025 * metrics["innerH"] <= metrics["workGap"] <= 0.075 * metrics["innerH"]
    assert len(metrics["projects"]) == 3
    for proj in metrics["projects"]:
        assert not proj["overflowX"]
        assert proj["bottom"] <= metrics["heroBottom"]
    # Confirm desktop intro remains left-anchored (not centered like mobile).
    desktop_align = page.evaluate("""() => {
        const hero = document.querySelector('.hero').getBoundingClientRect();
        const firstLine = document.querySelector('h1 span:first-child').getBoundingClientRect();
        return (firstLine.x + firstLine.width / 2) < (hero.x + hero.width / 2 - 100);
    }""")
    assert desktop_align


@pytest.mark.parametrize("page", [(320, 568), (375, 812), (390, 844), (430, 932)], indirect=True)
def test_mobile_hero_intro_centered(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    metrics = page.evaluate("""() => {
        const hero = document.querySelector('.hero').getBoundingClientRect();
        const center = hero.x + hero.width / 2;
        const cx = el => {
            const r = el.getBoundingClientRect();
            return r.x + r.width / 2;
        };
        return {
            center,
            h1Lines: [...document.querySelectorAll('h1 span')].map(cx),
            role: cx(document.querySelector('.role')),
            taglineLines: [...document.querySelectorAll('.tagline span')].map(cx),
            h1SecondOrigin: getComputedStyle(document.querySelector('h1 span:nth-child(2)')).transformOrigin,
        };
    }""")
    center = metrics["center"]
    assert len(metrics["h1Lines"]) == 2
    for line_cx in metrics["h1Lines"]:
        assert abs(line_cx - center) <= 1.5
    assert abs(metrics["role"] - center) <= 1.5
    assert len(metrics["taglineLines"]) == 2
    for line_cx in metrics["taglineLines"]:
        assert abs(line_cx - center) <= 1.5


@pytest.mark.parametrize("page", [(320, 568), (375, 812), (390, 844), (430, 932), (1366, 768)], indirect=True)
def test_journey_timeline_dates_and_mobile_layout(page):
    expected = [
        ("Aug 2023 – Sep 2024", "ALX Africa — Software Engineering, backend specialization."),
        ("Oct 2024 – Feb 2026", "Military service — completed."),
        ("Mar 2026 – Present", "Independent software and AI engineering projects."),
    ]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    items = page.evaluate("""() => [...document.querySelectorAll('#journey .timeline li')].map(li => {
        const time = li.querySelector('time');
        const span = li.querySelector('span');
        const tr = time.getBoundingClientRect();
        const sr = span.getBoundingClientRect();
        return {
            time: time.textContent.trim(),
            desc: span.textContent.trim(),
            timeOverflow: time.scrollWidth > time.clientWidth + 1,
            timeRight: tr.right,
            spanRight: sr.right,
            stacked: sr.top >= tr.bottom - 1,
            timeHeight: tr.height,
        };
    })""")
    assert [(i["time"], i["desc"]) for i in items] == expected
    vp_width = page.viewport_size["width"]
    for item in items:
        assert not item["timeOverflow"]
        assert item["timeRight"] <= vp_width
        assert item["spanRight"] <= vp_width
        assert item["timeHeight"] <= 34
        if vp_width <= 820:
            assert item["stacked"]
        else:
            assert not item["stacked"]


@pytest.mark.parametrize("page", [(320, 568), (375, 812), (390, 844), (430, 932)], indirect=True)
def test_mobile_contact_moon_beside_links_and_full_width_email(page):
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    page.evaluate("""() => {
        const img = document.querySelector('#contact .contact-art');
        img.loading = 'eager';
        return img.decode();
    }""")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    metrics = page.evaluate("""() => {
        const rect = el => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
        };
        const overlaps = (a, b) => !(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y);
        const layout = rect(document.querySelector('#contact .contact-layout'));
        const links = [...document.querySelectorAll('#contact .contact-links > *')].map(rect);
        const artEl = document.querySelector('#contact .contact-art');
        const art = rect(artEl);
        const launcher = rect(document.querySelector('#abu-launcher'));
        const footer = rect(document.querySelector('.footer-end'));
        return {
            layoutW: layout.w,
            links,
            art,
            naturalRatio: artEl.naturalWidth / artEl.naturalHeight,
            renderedRatio: art.w / art.h,
            artOverlapsLink: links.some(l => overlaps(art, l)),
            launcherOverlaps: overlaps(launcher, footer) || overlaps(launcher, art) || links.some(l => overlaps(launcher, l)),
        };
    }""")
    links = metrics["links"]
    art = metrics["art"]
    assert len(links) == 5
    # Email address spans full Contact content width.
    assert abs(links[0]["w"] - metrics["layoutW"]) <= 2
    # Accessible touch height for all Contact actions.
    assert all(l["h"] >= 43.5 for l in links)
    # Moon sits to the right of GitHub, LinkedIn, Résumé, and Ask Abu Prompt without overlap.
    assert not metrics["artOverlapsLink"]
    assert all(art["x"] >= l["right"] - 1 for l in links[1:])
    assert art["y"] >= links[1]["y"] - 4
    assert art["bottom"] <= links[4]["bottom"] + 4
    # Preserves original aspect ratio.
    assert abs(metrics["renderedRatio"] - metrics["naturalRatio"]) <= 0.03
    # No overlap with floating Ask Abu launcher.
    assert not metrics["launcherOverlaps"]


@pytest.mark.parametrize("page", [(280, 653)], indirect=True)
def test_very_narrow_contact_graceful_stacking(page):
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    page.evaluate("""() => {
        const img = document.querySelector('#contact .contact-art');
        img.loading = 'eager';
        return img.decode();
    }""")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    metrics = page.evaluate("""() => {
        const rect = el => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
        };
        const overlaps = (a, b) => !(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y);
        const links = [...document.querySelectorAll('#contact .contact-links > *')].map(rect);
        const art = rect(document.querySelector('#contact .contact-art'));
        const launcher = rect(document.querySelector('#abu-launcher'));
        const footer = rect(document.querySelector('.footer-end'));
        return {
            artBelowLinks: art.y >= links[4].bottom - 1,
            artOverlapsLink: links.some(l => overlaps(art, l)),
            launcherOverlaps: overlaps(launcher, footer) || overlaps(launcher, art) || links.some(l => overlaps(launcher, l)),
        };
    }""")
    assert metrics["artBelowLinks"]
    assert not metrics["artOverlapsLink"]
    assert not metrics["launcherOverlaps"]


@pytest.mark.parametrize("page", [(1366, 768)], indirect=True)
def test_desktop_contact_layout_unchanged(page):
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    metrics = page.evaluate("""() => {
        const title = document.querySelector('#contact-title').getBoundingClientRect();
        const linksBox = document.querySelector('#contact .contact-links').getBoundingClientRect();
        const art = document.querySelector('#contact .contact-art').getBoundingClientRect();
        const borderLeft = parseFloat(getComputedStyle(document.querySelector('#contact .contact-links')).borderLeftWidth);
        return {
            threeColumns: title.right < linksBox.x && linksBox.right < art.x,
            borderLeft,
        };
    }""")
    assert metrics["threeColumns"]
    assert metrics["borderLeft"] >= 1


@pytest.mark.parametrize("page", [(320, 568), (375, 812), (768, 1024), (1366, 768)], indirect=True)
def test_hero_removed_illustrations_absent_and_preserved_art_loaded(page):
    expect(page.locator(".sigma")).to_have_count(0)
    expect(page.locator(".cassette")).to_have_count(0)
    expect(page.locator('img[src*="sigma-eye-pear"]')).to_have_count(0)
    expect(page.locator('img[src*="orange-cassette"]')).to_have_count(0)

    for selector in [".hero .corner", ".hero .moon", ".hero .waves", ".hero .insect", ".hero .rose", ".hero .portrait"]:
        img = page.locator(selector)
        expect(img).to_have_count(1)
        expect(img).to_be_visible()
        assert img.evaluate("e => e.complete && e.naturalWidth > 0")


@pytest.mark.parametrize(
    "page",
    [(320, 568), (375, 667), (375, 812), (390, 844), (430, 932), (667, 375), (768, 1024), (820, 1024)],
    indirect=True,
)
def test_mobile_hero_moon_upper_right_above_name(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    metrics = page.evaluate("""() => {
        const rect = el => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
        };
        const overlaps = (a, b) => !(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y);
        const hero = rect(document.querySelector('.hero'));
        const moonEl = document.querySelector('.hero > .moon');
        const moon = rect(moonEl);
        const nav = rect(document.querySelector('.hero nav'));
        const h1 = rect(document.querySelector('.hero h1'));
        const intro = rect(document.querySelector('.hero .intro'));
        const corner = rect(document.querySelector('.hero .corner'));
        const collage = rect(document.querySelector('.hero .collage'));
        const portrait = rect(document.querySelector('.hero .portrait'));
        const work = rect(document.querySelector('.hero .work'));
        return {
            hero,
            moon,
            nav,
            h1,
            position: getComputedStyle(moonEl).position,
            parentIsHero: moonEl.parentElement.classList.contains('hero'),
            naturalRatio: moonEl.naturalWidth / moonEl.naturalHeight,
            renderedRatio: moon.w / moon.h,
            overlapsAny: [nav, h1, intro, corner, collage, portrait, work].some(other => overlaps(moon, other)),
        };
    }""")
    hero = metrics["hero"]
    moon = metrics["moon"]
    nav = metrics["nav"]
    h1 = metrics["h1"]

    assert metrics["parentIsHero"]
    assert metrics["position"] == "absolute"
    # Positioned in the upper-right area of the hero, below nav and above the name.
    assert moon["x"] >= hero["x"] + hero["w"] * 0.5
    assert moon["right"] <= hero["right"]
    assert moon["y"] >= nav["bottom"] - 0.5
    assert moon["bottom"] <= h1["y"] + 0.5
    # Zero overlap with navigation, name, intro, corner blot, collage, portrait, or Selected Work.
    assert not metrics["overlapsAny"]
    # Natural proportions preserved.
    assert abs(metrics["renderedRatio"] - metrics["naturalRatio"]) <= 0.03


@pytest.mark.parametrize("page", [(821, 1024), (1280, 720), (1366, 768), (1920, 1080)], indirect=True)
def test_desktop_hero_moon_position_and_proportions_preserved(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    metrics = page.evaluate("""() => {
        const rect = el => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
        };
        const overlaps = (a, b) => !(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y);
        const heroEl = document.querySelector('.hero');
        const hero = rect(heroEl);
        const borderBottom = parseFloat(getComputedStyle(heroEl).borderBottomWidth) || 0;
        const paddingH = hero.h - borderBottom;
        const moonEl = document.querySelector('.hero > .moon');
        const moon = rect(moonEl);
        const nav = rect(document.querySelector('.hero nav'));
        const h1 = rect(document.querySelector('.hero h1'));
        const insect = rect(document.querySelector('.hero .insect'));
        const portrait = rect(document.querySelector('.hero .portrait'));
        const ayn = rect(document.querySelector('.hero .ayn'));
        return {
            leftPct: (moon.x - hero.x) / hero.w,
            topPct: (moon.y - hero.y) / paddingH,
            widthPct: moon.w / hero.w,
            heightPct: moon.h / paddingH,
            overlapsContent: [h1, insect, portrait].some(other => overlaps(moon, other)),
            navAboveMoonTop: moon.y > nav.y,
            pointerEvents: getComputedStyle(moonEl).pointerEvents,
            aynVisible: ayn.w > 0 && ayn.h > 0,
        };
    }""")
    assert abs(metrics["leftPct"] - 0.841) <= 0.002
    assert abs(metrics["topPct"] - 0.062) <= 0.002
    assert abs(metrics["widthPct"] - 0.16) <= 0.002
    assert abs(metrics["heightPct"] - 0.204) <= 0.002
    assert not metrics["overlapsContent"]
    assert metrics["navAboveMoonTop"]
    assert metrics["pointerEvents"] == "none"
    assert metrics["aynVisible"]
