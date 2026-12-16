"""Browser tests. Run with: pytest tests/test_browser.py  (needs: pip install playwright pytest, and Chrome)."""
import csv, io, os
from pathlib import Path
import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / "index.html").as_uri()          # opened as a local file, as in the lab
SHOTS = os.environ.get("SHOTS")


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        yield b
        b.close()


def open_page(browser, query=""):
    page = browser.new_context(viewport={"width": 1366, "height": 768}, accept_downloads=True).new_page()
    page.errors = []
    page.on("pageerror", lambda e: page.errors.append(str(e)))
    page.on("request", lambda r: page.errors.append("network: " + r.url) if r.url.startswith("http") else None)
    page.goto(URL + query)
    return page


def begin(page, num):
    page.fill("#pnum", str(num)); page.check("#consent"); page.click("#setup button")


def shot(page, name):
    if SHOTS:
        page.screenshot(path=f"{SHOTS}/{name}.png")


def test_ownership_and_color_change_exactly_the_same_pixels(browser):
    page = open_page(browser)
    r = page.evaluate("""() => {
      const cfg = CONFIG, out = [];
      const render = (task, t, ch) => { const c = document.createElement('canvas'); c.width = 900; c.height = 600;
        const x = c.getContext('2d'); STIMULI.clear(x, cfg); STIMULI.drawDisplay(x, task, t, ch, cfg); return new Uint32Array(x.getImageData(0,0,900,600).data.buffer); };
      const trials = DESIGN.buildSession(3, cfg).tasks.find(t => t.task === 'ownership').blocks.flat().slice(0, 60);
      for (const t of trials) {
        const [a, b, c, d] = [render('ownership', t, false), render('ownership', t, true), render('color', t, false), render('color', t, true)];
        let n = 0, same = true;
        for (let i = 0; i < a.length; i++) { const o = a[i] !== b[i], k = c[i] !== d[i]; n += o; if (o !== k || (o && (a[i] !== c[i] || b[i] !== d[i]))) same = false; }
        out.push([n, same]);
      }
      return out; }""")
    assert all(same and n == 70 * 60 for n, same in r)


def test_short_session_with_real_key_presses(browser):
    page = open_page(browser, "?quick=1")
    shot(page, "start")
    begin(page, 2)
    seen, stage_no = set(), 0
    with page.expect_download(timeout=240_000) as dl:
        while True:
            page.wait_for_function("document.querySelector('.jspsych-btn, [data-stage=test]') || document.querySelector('.researcher')", timeout=20_000)
            if page.query_selector(".researcher"):
                break
            if page.query_selector("[data-stage=test]"):
                stage_no += 1
                if stage_no in (3, 23, 43):
                    shot(page, f"test{stage_no}")
                if stage_no == 6:                      # let one trial time out
                    page.wait_for_function("!document.querySelector('[data-stage=test]')", timeout=5000)
                    continue
                page.wait_for_timeout(200)
                page.keyboard.press("m" if stage_no % 2 else "Z")   # caps lock must not matter
                page.wait_for_function("!document.querySelector('[data-stage=test]')")
            else:
                h = page.inner_text(".page h1") if page.query_selector(".page h1") else ""
                if h and h not in seen:
                    seen.add(h); page.wait_for_timeout(150); shot(page, "page_" + h.lower().replace(" ", "_"))
                page.locator(".jspsych-btn").last.click()   # "Start the task" on the practice page
                page.wait_for_timeout(60)
    shot(page, "end")
    assert dl.value.suggested_filename.startswith("DEMO_P02_")
    rows = list(csv.DictReader(io.StringIO(Path(dl.value.path()).read_text())))
    main = [r for r in rows if r["phase"] == "main"]
    assert len(main) == 36 and len(rows) == 36 + 12
    late = [r for r in rows if r["response"] == "none"]
    assert len(late) == 1 and late[0]["correct"] == "0"
    for r in rows:
        want = 1500 if r["phase"] == "practice_slow" else 500
        assert abs(float(r["memory_shown_ms"]) - want) < 34 and abs(float(r["delay_shown_ms"]) - float(r["delay_ms"])) < 34
        if r["response"] != "none":
            assert (r["response"] == "different") == (r["key"].lower() == "m")
            assert r["correct"] == str(int((r["response"] == "different") == (r["is_change"] == "1")))
            assert 150 < float(r["rt_ms"]) < 1200
    print("\nmemory", sorted({r["memory_shown_ms"] for r in main})[:8], "delay", sorted({(r["delay_ms"], r["delay_shown_ms"]) for r in main})[:8], "hz", rows[0]["refresh_hz"])
    assert page.errors == []


def test_full_simulated_session_saves_every_trial_and_a_backup(browser):
    page = open_page(browser, "?simulate=1")
    with page.expect_download(timeout=120_000) as dl:
        begin(page, 5)
    text = Path(dl.value.path()).read_text()
    rows = list(csv.DictReader(io.StringIO(text)))
    main = [r for r in rows if r["phase"] == "main"]
    assert len(main) == 540 and all(r["simulated"] == "1" for r in rows)
    assert dl.value.suggested_filename.startswith("SIM_P05_")
    assert page.evaluate("STORAGE.readBackup(STORAGE.backups()[0])") == text
    page.reload()
    assert page.locator("#backup-list li").count() == 1       # recoverable from the start page
    if os.environ.get("KEEP"):
        Path(os.environ["KEEP"]).write_text(text)
    assert page.errors == []


def test_pages_shown_to_participants_never_mention_imagery():
    text = " ".join((ROOT / f).read_text().lower() for f in ("index.html", "src/experiment.js", "src/config.js", "src/plugin-change-detection.js"))
    for word in ("imagery", "imagin", "aphant", "vviq", "vivid", "mental"):
        assert word not in text
