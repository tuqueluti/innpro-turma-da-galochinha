from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image

WEB_DIR = Path(r"C:\Users\lutip\.gemini\antigravity\scratch\innpro-galochinha-web")
OUT_DIR = WEB_DIR / "lab"
ART_DIR = Path(r"C:\Users\lutip\.gemini\antigravity\brain\c25e14d6-3da7-4ef2-bc8a-f1edea76bb89")
OUT_DIR.mkdir(parents=True, exist_ok=True)

URL = "http://127.0.0.1:4321/"

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        headless=True,
    )

    # ================= 1) DESKTOP 1440x900 DIEGETIC PUDDLE AUDIT =================
    ctx_d = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page_d = ctx_d.new_page()
    errors = []
    page_d.on("pageerror", lambda e: errors.append(f"DESKTOP_ERR: {e}"))
    page_d.on("console", lambda m: errors.append(f"DESKTOP_CONSOLE: {m.text}") if m.type == "error" else None)

    page_d.goto(URL, wait_until="networkidle")
    page_d.wait_for_timeout(1200)
    has_ext_player = page_d.evaluate("() => Boolean(document.getElementById('liquid-player-wrap'))")
    print(f"[DESKTOP] External player DOM exists={has_ext_player} (expected False)")
    page_d.screenshot(path=str(OUT_DIR / "d1_hero_turma_poca.png"))

    # Test pure scroll WITHOUT any click first -> verify automatic playback in the water!
    page_d.evaluate("""() => {
        const j = document.getElementById('puddle-journey');
        const maxS = j.offsetHeight - window.innerHeight;
        window.scrollTo({ top: maxS * 0.85, behavior: 'instant' });
    }""")
    page_d.wait_for_timeout(950)
    auto_no_click = page_d.evaluate("""() => {
        const v = document.getElementById('main-video');
        return { paused: v.paused, currentTime: v.currentTime, readyState: v.readyState, muted: v.muted };
    }""")
    print(f"[DESKTOP] Pure scroll (zero clicks) autoplay state={auto_no_click}")

    # Scroll back to top and test normal user flow: hover character -> click Botinha to stomp!
    page_d.evaluate("() => window.scrollTo({ top: 0, behavior: 'instant' })")
    page_d.wait_for_timeout(450)

    dino = page_d.locator('.char-actor[data-char="dino"]')
    box = dino.bounding_box()
    page_d.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page_d.wait_for_timeout(220)
    dino_excited = dino.evaluate("el => el.classList.contains('is-excited')")
    print(f"[DESKTOP] Dino hover excited={dino_excited}")
    page_d.screenshot(path=str(OUT_DIR / "d2_hover_reaction.png"))

    # Mid-scroll camera transition (scrollProgress ~ 0.36: characters hopping out, puddle tilting overhead)
    page_d.evaluate("""() => {
        const j = document.getElementById('puddle-journey');
        window.scrollTo({ top: (j.offsetHeight - window.innerHeight) * 0.36, behavior: 'instant' });
    }""")
    page_d.wait_for_timeout(350)
    page_d.screenshot(path=str(OUT_DIR / "d3_overhead_puddle_transition.png"))

    # Click Botinha scrollbar thumb -> stomps & dives to overhead puddle with unmuted autoplay!
    page_d.locator("#boot-thumb").click()
    page_d.wait_for_timeout(1100)
    stomp_play = page_d.evaluate("""() => {
        const v = document.getElementById('main-video');
        return { paused: v.paused, muted: v.muted, currentTime: v.currentTime, w: v.videoWidth, h: v.videoHeight };
    }""")
    print(f"[DESKTOP] After Boot Stomp click -> video state={stomp_play}")
    page_d.screenshot(path=str(OUT_DIR / "d4_puddle_video_autoplay.png"))

    # Seek to active karaoke lyric & glide mouse across the water surface to show ripples OVER the submerged video!
    page_d.evaluate("() => { const v = document.getElementById('main-video'); v.currentTime = 14.4; }")
    page_d.wait_for_timeout(450)
    page_d.mouse.move(680, 440)
    page_d.wait_for_timeout(80)
    page_d.mouse.move(740, 470)
    page_d.wait_for_timeout(120)
    page_d.screenshot(path=str(OUT_DIR / "d5_submerged_karaoke_ripples.png"))
    page_d.evaluate("() => document.getElementById('main-video').pause()")

    # Closing 3 Real Boots Showcase
    page_d.evaluate("() => window.scrollTo(0, document.body.scrollHeight)")
    page_d.wait_for_timeout(500)
    page_d.screenshot(path=str(OUT_DIR / "d6_boots_close.png"))

    # ================= 2) MOBILE PHONE 390x844 TOUCH AUDIT =================
    ctx_m = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
    )
    page_m = ctx_m.new_page()
    page_m.on("pageerror", lambda e: errors.append(f"MOBILE_ERR: {e}"))
    page_m.on("console", lambda m: errors.append(f"MOBILE_CONSOLE: {m.text}") if m.type == "error" else None)

    page_m.goto(URL, wait_until="networkidle")
    page_m.wait_for_timeout(1200)
    page_m.screenshot(path=str(OUT_DIR / "m1_mobile_hero.png"))

    # Tap Astronauta on mobile
    astro_m = page_m.locator('.char-actor[data-char="astronauta"]')
    astro_m.tap()
    page_m.wait_for_timeout(220)
    page_m.screenshot(path=str(OUT_DIR / "m2_mobile_tap_reaction.png"))

    # Mid transition on mobile
    page_m.evaluate("""() => {
        const j = document.getElementById('puddle-journey');
        window.scrollTo({ top: (j.offsetHeight - window.innerHeight) * 0.36, behavior: 'instant' });
    }""")
    page_m.wait_for_timeout(350)
    page_m.screenshot(path=str(OUT_DIR / "m3_mobile_overhead_transition.png"))

    # Tap "PISAR NA POÇA!" / Boot on mobile -> dives into vertical 9:16 lagoon with automatic video in water!
    page_m.evaluate("() => window.scrollTo({ top: 0, behavior: 'instant' })")
    page_m.wait_for_timeout(200)
    page_m.locator("#stomp-cta").tap()
    page_m.wait_for_timeout(1200)
    mob_play = page_m.evaluate("""() => {
        const v = document.getElementById('main-video');
        return { paused: v.paused, muted: v.muted, currentTime: v.currentTime, src: v.currentSrc, w: v.videoWidth, h: v.videoHeight };
    }""")
    print(f"[MOBILE ] After Stomp CTA tap -> video state={mob_play}")
    page_m.screenshot(path=str(OUT_DIR / "m4_mobile_lagoon_autoplay.png"))

    # Seek to active vertical karaoke line & tap puddle water to spawn ripples right over the submerged 9:16 clip!
    page_m.evaluate("() => { const v = document.getElementById('main-video'); v.currentTime = 12.2; }")
    page_m.wait_for_timeout(450)
    page_m.screenshot(path=str(OUT_DIR / "m5_mobile_lagoon_karaoke.png"))

    browser.close()

print("CONSOLE/PAGE ERRORS:", errors)
assert len(errors) == 0, f"Unexpected errors: {errors}"

# Stitch Desktop 3x2 + Mobile 5x1 Visual Audit Contact Sheets!
d_imgs = [Image.open(OUT_DIR / n).resize((640, 400), Image.LANCZOS) for n in (
    "d1_hero_turma_poca.png", "d2_hover_reaction.png", "d3_overhead_puddle_transition.png",
    "d4_puddle_video_autoplay.png", "d5_submerged_karaoke_ripples.png", "d6_boots_close.png"
)]
d_grid = Image.new("RGB", (640 * 3, 400 * 2), (8, 24, 42))
for i, im in enumerate(d_imgs):
    r, c = divmod(i, 3)
    d_grid.paste(im, (c * 640, r * 400))
d_grid.save(OUT_DIR / "qc_web_desktop_6states.png")
d_grid.save(ART_DIR / "entrega_web_desktop_6states.png")

m_imgs = [Image.open(OUT_DIR / n).resize((312, 675), Image.LANCZOS) for n in (
    "m1_mobile_hero.png", "m2_mobile_tap_reaction.png", "m3_mobile_overhead_transition.png",
    "m4_mobile_lagoon_autoplay.png", "m5_mobile_lagoon_karaoke.png"
)]
m_grid = Image.new("RGB", (312 * 5, 675), (8, 24, 42))
for i, im in enumerate(m_imgs):
    m_grid.paste(im, (i * 312, 0))
m_grid.save(OUT_DIR / "qc_web_mobile_5states.png")
m_grid.save(ART_DIR / "entrega_web_mobile_5states.png")
print("SAVED DESKTOP & MOBILE VISUAL AUDIT GRIDS!")
