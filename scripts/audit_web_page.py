from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image
import time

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

    # ================= 1) DESKTOP 1440x900 AUDIT =================
    ctx_d = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page_d = ctx_d.new_page()
    errors = []
    page_d.on("pageerror", lambda e: errors.append(str(e)))
    page_d.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

    page_d.goto(URL, wait_until="networkidle")
    page_d.wait_for_timeout(1200)  # let all 5 characters finish hopping into the puddle!
    page_d.screenshot(path=str(OUT_DIR / "d1_hero_turma_poca.png"))

    # Hover over Dino to verify mouse reaction (.is-excited + jump pose swap!)
    dino = page_d.locator('.char-actor[data-char="dino"]')
    box = dino.bounding_box()
    page_d.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page_d.wait_for_timeout(220)
    dino_excited = dino.evaluate("el => el.classList.contains('is-excited')")
    dino_src = dino.locator("img").get_attribute("src")
    print(f"[DESKTOP] Dino hover excited={dino_excited}, src={dino_src}")
    page_d.screenshot(path=str(OUT_DIR / "d2_hover_reaction.png"))

    # Click the signature "Botinha que Pisa" scrollbar thumb -> verify stomp + camera tilt to overhead puddle!
    boot_thumb = page_d.locator("#boot-thumb")
    boot_thumb.click()
    page_d.wait_for_timeout(950)
    scroll_mid = page_d.evaluate("() => window.scrollY")
    print(f"[DESKTOP] After 1st Boot Stomp click -> scrollY={scroll_mid}")
    page_d.screenshot(path=str(OUT_DIR / "d3_overhead_puddle_transition.png"))

    # Click the boot thumb a 2nd time -> camera centers overhead & Liquid Video Player emerges in center of puddle!
    boot_thumb.click()
    page_d.wait_for_timeout(1050)
    scroll_peak = page_d.evaluate("() => window.scrollY")
    player_op = page_d.locator("#liquid-player-wrap").evaluate("el => getComputedStyle(el).opacity")
    print(f"[DESKTOP] After 2nd Boot Stomp click -> scrollY={scroll_peak}, player opacity={player_op}")
    page_d.screenshot(path=str(OUT_DIR / "d4_liquid_player_center.png"))

    # Test clicking Big Play Button inside the puddle player!
    page_d.locator("#big-play-btn").click()
    page_d.wait_for_timeout(900)
    vid_playing = page_d.evaluate("() => { const v = document.getElementById('main-video'); return !v.paused && v.readyState >= 2; }")
    print(f"[DESKTOP] Video playing inside puddle={vid_playing}")
    page_d.screenshot(path=str(OUT_DIR / "d5_video_playing_karaoke.png"))
    page_d.evaluate("() => document.getElementById('main-video').pause()")

    # Scroll to Closing 3 Real Boots Showcase
    page_d.evaluate("() => window.scrollTo(0, document.body.scrollHeight)")
    page_d.wait_for_timeout(600)
    page_d.screenshot(path=str(OUT_DIR / "d6_boots_close.png"))

    # ================= 2) MOBILE PHONE 390x844 TOUCH AUDIT =================
    ctx_m = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
    )
    page_m = ctx_m.new_page()
    page_m.on("pageerror", lambda e: errors.append(f"MOBILE: {e}"))
    page_m.goto(URL, wait_until="networkidle")
    page_m.wait_for_timeout(1200)
    page_m.screenshot(path=str(OUT_DIR / "m1_mobile_hero.png"))

    # Tap Astronauta on mobile touch -> verify reaction!
    astro_m = page_m.locator('.char-actor[data-char="astronauta"]')
    astro_m.tap()
    page_m.wait_for_timeout(220)
    astro_excited = astro_m.evaluate("el => el.classList.contains('is-excited')")
    print(f"[MOBILE ] Astronauta tap excited={astro_excited}")
    page_m.screenshot(path=str(OUT_DIR / "m2_mobile_tap_reaction.png"))

    # Tap "PISAR NA POÇA!" button twice on mobile -> dive into Liquid Player -> switch to Reels 9:16 tab!
    page_m.locator("#stomp-cta").tap()
    page_m.wait_for_timeout(900)
    page_m.screenshot(path=str(OUT_DIR / "m3_mobile_overhead_puddle.png"))

    page_m.locator("#boot-thumb").tap()
    page_m.wait_for_timeout(1000)
    page_m.screenshot(path=str(OUT_DIR / "m4_mobile_player_16x9.png"))

    # Tap Reels 9:16 tab on mobile!
    page_m.locator('.format-tab[data-format="9x16"]').tap()
    page_m.wait_for_timeout(500)
    page_m.screenshot(path=str(OUT_DIR / "m5_mobile_player_reels_9x16.png"))

    browser.close()

print("CONSOLE/PAGE ERRORS:", errors)

# Stitch Desktop 3x2 + Mobile 5x1 Visual Audit Contact Sheets!
d_imgs = [Image.open(OUT_DIR / n).resize((640, 400), Image.LANCZOS) for n in (
    "d1_hero_turma_poca.png", "d2_hover_reaction.png", "d3_overhead_puddle_transition.png",
    "d4_liquid_player_center.png", "d5_video_playing_karaoke.png", "d6_boots_close.png"
)]
d_grid = Image.new("RGB", (640 * 3, 400 * 2), (8, 24, 42))
for i, im in enumerate(d_imgs):
    r, c = divmod(i, 3)
    d_grid.paste(im, (c * 640, r * 400))
d_grid.save(OUT_DIR / "qc_web_desktop_6states.png")
d_grid.save(ART_DIR / "entrega_web_desktop_6states.png")

m_imgs = [Image.open(OUT_DIR / n).resize((312, 675), Image.LANCZOS) for n in (
    "m1_mobile_hero.png", "m2_mobile_tap_reaction.png", "m3_mobile_overhead_puddle.png",
    "m4_mobile_player_16x9.png", "m5_mobile_player_reels_9x16.png"
)]
m_grid = Image.new("RGB", (312 * 5, 675), (8, 24, 42))
for i, im in enumerate(m_imgs):
    m_grid.paste(im, (i * 312, 0))
m_grid.save(OUT_DIR / "qc_web_mobile_5states.png")
m_grid.save(ART_DIR / "entrega_web_mobile_5states.png")
print("SAVED DESKTOP & MOBILE VISUAL AUDIT GRIDS!")
