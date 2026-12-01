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

    # ================= 0) COLD CACHE FIRST-LOAD STRESS AUDIT =================
    ctx_cold = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page_cold = ctx_cold.new_page()
    cdp = ctx_cold.new_cdp_session(page_cold)
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.send(
        "Network.emulateNetworkConditions",
        {
            "offline": False,
            "latency": 75,
            "downloadThroughput": 2_200_000,  # ~17.6 Mbps realistic cold 4G/Wi-Fi
            "uploadThroughput": 1_000_000,
        },
    )
    page_cold.goto(URL, wait_until="domcontentloaded")
    page_cold.wait_for_timeout(35)
    page_cold.screenshot(path=str(OUT_DIR / "cold_t35ms_first_paint.png"))
    glitch_at_0 = page_cold.evaluate("""() => {
        return Array.from(document.querySelectorAll('.char-actor')).some(el => {
            const op = parseFloat(getComputedStyle(el).opacity || '0');
            const r = el.getBoundingClientRect();
            return op > 0.05 && r.left < 60 && r.top < 60;
        });
    }""")
    print(f"[COLD LOAD] Any character stacked at (0,0) on first paint={glitch_at_0} (expected False)")
    assert not glitch_at_0, "FOUC detected at (0,0) on cold first paint!"

    page_cold.wait_for_timeout(1250)
    page_cold.screenshot(path=str(OUT_DIR / "cold_t1285ms_settled.png"))
    all_landed = page_cold.evaluate("""() => {
        return Array.from(document.querySelectorAll('.char-actor')).every(el => parseFloat(getComputedStyle(el).opacity) > 0.9);
    }""")
    print(f"[COLD LOAD] All 5 characters cleanly landed={all_landed} (expected True)")
    assert all_landed, "Characters did not finish landing cleanly on cold load!"
    ctx_cold.close()

    # ================= 1) DESKTOP 1440x900 + CUSTOM BOOT CURSOR AUDIT =================
    ctx_d = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page_d = ctx_d.new_page()
    errors = []
    page_d.on("pageerror", lambda e: errors.append(f"DESKTOP_ERR: {e}"))
    page_d.on("console", lambda m: errors.append(f"DESKTOP_CONSOLE: {m.text}") if m.type == "error" else None)

    page_d.goto(URL, wait_until="domcontentloaded")
    page_d.wait_for_timeout(1100)

    # Move mouse into scene -> verify Pink Boot Cursor is active & native OS cursor is hidden!
    page_d.mouse.move(620, 320)
    page_d.wait_for_timeout(120)
    cursor_pink = page_d.evaluate("""() => {
        const c = document.getElementById('boot-cursor');
        const img = document.getElementById('boot-cursor-img');
        return {
            active: c.classList.contains('is-active'),
            liveClass: document.documentElement.classList.contains('boot-cursor-live'),
            bodyCursor: getComputedStyle(document.body).cursor,
            src: img.getAttribute('src')
        };
    }""")
    print(f"[DESKTOP] Initial Boot Cursor state={cursor_pink}")
    assert cursor_pink["active"] and cursor_pink["bodyCursor"] == "none" and "rosa" in cursor_pink["src"]
    page_d.screenshot(path=str(OUT_DIR / "d1_hero_turma_poca.png"))

    # Select BLUE boot on scrollbar color dot -> verify Mouse Pointer immediately becomes Blue Boot!
    page_d.locator('.color-dot[data-color="azul"]').click()
    page_d.wait_for_timeout(150)

    dino = page_d.locator('.char-actor[data-char="dino"]')
    box = dino.bounding_box()
    page_d.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] * 0.55)
    page_d.wait_for_timeout(200)
    cursor_blue = page_d.evaluate("() => document.getElementById('boot-cursor-img').getAttribute('src')")
    dino_excited = dino.evaluate("el => el.classList.contains('is-excited')")
    print(f"[DESKTOP] After selecting Azul -> cursor={cursor_blue}, Dino excited={dino_excited}")
    assert "azul" in cursor_blue and dino_excited
    page_d.screenshot(path=str(OUT_DIR / "d2_hover_reaction.png"))

    # Mid-scroll camera transition
    page_d.evaluate("""() => {
        const j = document.getElementById('puddle-journey');
        window.scrollTo({ top: (j.offsetHeight - window.innerHeight) * 0.36, behavior: 'instant' });
    }""")
    page_d.wait_for_timeout(350)
    page_d.screenshot(path=str(OUT_DIR / "d3_overhead_puddle_transition.png"))

    # Click Botinha scrollbar thumb -> stomps & dives to overhead puddle with unmuted autoplay!
    page_d.locator("#boot-thumb").click()
    page_d.wait_for_timeout(1200)
    stomp_play = page_d.evaluate("""() => {
        const v = document.getElementById('main-video');
        return { paused: v.paused, muted: v.muted, currentTime: v.currentTime, w: v.videoWidth, h: v.videoHeight };
    }""")
    print(f"[DESKTOP] After Boot Stomp click -> video state={stomp_play}")
    assert not stomp_play["paused"]
    page_d.screenshot(path=str(OUT_DIR / "d4_puddle_video_autoplay.png"))

    # Seek to active karaoke lyric & glide Blue Boot mouse pointer across the water surface!
    page_d.evaluate("() => { const v = document.getElementById('main-video'); v.currentTime = 14.4; }")
    page_d.wait_for_timeout(450)
    page_d.mouse.move(680, 430)
    page_d.wait_for_timeout(80)
    page_d.mouse.move(760, 460)
    page_d.wait_for_timeout(120)
    page_d.screenshot(path=str(OUT_DIR / "d5_submerged_karaoke_ripples.png"))
    page_d.evaluate("() => document.getElementById('main-video').pause()")

    # Closing 3 Real Boots Showcase -> click Black Boot card & verify pointer becomes Black Boot!
    page_d.evaluate("() => window.scrollTo(0, document.body.scrollHeight)")
    page_d.wait_for_timeout(450)
    page_d.locator('.boot-card[data-boot-card="preta"]').click()
    page_d.mouse.move(720, 560)
    page_d.wait_for_timeout(200)
    cursor_black = page_d.evaluate("() => document.getElementById('boot-cursor-img').getAttribute('src')")
    print(f"[DESKTOP] After clicking Preta card -> cursor={cursor_black}")
    assert "preta" in cursor_black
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

    page_m.goto(URL, wait_until="domcontentloaded")
    page_m.wait_for_timeout(1100)
    mob_cursor_disp = page_m.evaluate("() => getComputedStyle(document.getElementById('boot-cursor')).display")
    print(f"[MOBILE ] Boot cursor display on touch={mob_cursor_disp} (expected 'none')")
    assert mob_cursor_disp == "none"
    page_m.screenshot(path=str(OUT_DIR / "m1_mobile_hero.png"))

    astro_m = page_m.locator('.char-actor[data-char="astronauta"]')
    astro_m.tap()
    page_m.wait_for_timeout(220)
    page_m.screenshot(path=str(OUT_DIR / "m2_mobile_tap_reaction.png"))

    page_m.evaluate("""() => {
        const j = document.getElementById('puddle-journey');
        window.scrollTo({ top: (j.offsetHeight - window.innerHeight) * 0.36, behavior: 'instant' });
    }""")
    page_m.wait_for_timeout(350)
    page_m.screenshot(path=str(OUT_DIR / "m3_mobile_overhead_transition.png"))

    page_m.evaluate("() => window.scrollTo({ top: 0, behavior: 'instant' })")
    page_m.wait_for_timeout(200)
    page_m.locator("#stomp-cta").tap()
    page_m.wait_for_timeout(1200)
    mob_play = page_m.evaluate("""() => {
        const v = document.getElementById('main-video');
        return { paused: v.paused, muted: v.muted, currentTime: v.currentTime, src: v.currentSrc };
    }""")
    print(f"[MOBILE ] After Stomp CTA tap -> video state={mob_play}")
    assert not mob_play["paused"]
    page_m.screenshot(path=str(OUT_DIR / "m4_mobile_lagoon_autoplay.png"))

    page_m.evaluate("() => { const v = document.getElementById('main-video'); v.currentTime = 12.2; }")
    page_m.wait_for_timeout(450)
    page_m.screenshot(path=str(OUT_DIR / "m5_mobile_lagoon_karaoke.png"))

    browser.close()

print("CONSOLE/PAGE ERRORS:", errors)
assert len(errors) == 0, f"Unexpected errors: {errors}"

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
