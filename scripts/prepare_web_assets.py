import json, shutil, subprocess
from pathlib import Path
from PIL import Image

SRC_PROJ = Path(r"C:\Users\lutip\.gemini\antigravity\scratch\innpro-turma-da-galochinha")
WEB_PROJ = Path(r"C:\Users\lutip\.gemini\antigravity\scratch\innpro-galochinha-web")
PUB = WEB_PROJ / "public"
for sub in ("sprites", "boots", "brand", "video", "sfx"):
    (PUB / sub).mkdir(parents=True, exist_ok=True)

# 1) Optimize & export crisp WebP alpha sprites (max height 560px -> ~25-55 KB each for <1s LCP!)
SPRITE_LIST = [
    ("astro_idle.webp",    SRC_PROJ / "assets" / "sprites_pdf_oficial" / "pdf_astronauta_acenando.png"),
    ("astro_jump.webp",    SRC_PROJ / "assets" / "sprites_pdf_oficial" / "pdf_astronauta_poca.png"),
    ("dino_idle.webp",     SRC_PROJ / "assets" / "sprites_pdf_oficial" / "pdf_dino_sorrindo.png"),
    ("dino_jump.webp",     SRC_PROJ / "assets" / "sprites" / "dino_ovo_roar.png"),
    ("macaco_idle.webp",   SRC_PROJ / "assets" / "sprites_pdf_oficial" / "pdf_macaco_joinha.png"),
    ("macaco_jump.webp",   SRC_PROJ / "assets" / "sprites_pdf_oficial" / "pdf_macaco_banana_lama.png"),
    ("unicornio_idle.webp",SRC_PROJ / "assets" / "sprites_pdf_oficial" / "pdf_unicornio_sorrindo.png"),
    ("unicornio_jump.webp",SRC_PROJ / "assets" / "sprites_pdf_oficial" / "pdf_unicornio_estrelas.png"),
    ("vaquinha_idle.webp", SRC_PROJ / "assets" / "sprites_pdf_oficial" / "pdf_vaquinha_sorrindo.png"),
    ("vaquinha_jump.webp", SRC_PROJ / "assets" / "sprites_pdf_oficial" / "pdf_vaquinha_coracoes.png"),
]

for dst_name, src_path in SPRITE_LIST:
    im = Image.open(src_path).convert("RGBA")
    # Trim transparent margins cleanly so hitboxes & puddle feet anchors are exact!
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    max_h = 520
    if im.height > max_h:
        w = round(im.width * (max_h / im.height))
        im = im.resize((w, max_h), Image.LANCZOS)
    out_p = PUB / "sprites" / dst_name
    im.save(out_p, "WEBP", quality=88, method=6)
    print(f"Sprite {dst_name:22s}: {im.size} ({out_p.stat().st_size // 1024} KB)")

# 2) Optimize real InnPro PVC boots (WebP alpha)
for bname in ("galocha_rosa", "galocha_preta", "galocha_azul"):
    im = Image.open(SRC_PROJ / "assets" / "boots" / f"{bname}.png").convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    max_h = 420
    if im.height > max_h:
        w = round(im.width * (max_h / im.height))
        im = im.resize((w, max_h), Image.LANCZOS)
    out_p = PUB / "boots" / f"{bname}.webp"
    im.save(out_p, "WEBP", quality=90, method=6)
    print(f"Boot   {bname:22s}: {im.size} ({out_p.stat().st_size // 1024} KB)")

# 3) Copy official SVGs & optimize brand WebPs
shutil.copy2(SRC_PROJ / "brand" / "logo_innpro_cor.svg", PUB / "brand" / "logo_innpro_cor.svg")
shutil.copy2(SRC_PROJ / "brand" / "logo_innpro_branca.svg", PUB / "brand" / "logo_innpro_branca.svg")
for lname, max_w in [
    ("titulo_turma_galochinha_oficial", 960),
    ("innpro_kids_oficial_azul", 420),
    ("innpro_kids_oficial_branco", 420),
]:
    im = Image.open(SRC_PROJ / "remotion-video" / "public" / "brand" / f"{lname}.png").convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    if im.width > max_w:
        h = round(im.height * (max_w / im.width))
        im = im.resize((max_w, h), Image.LANCZOS)
    out_p = PUB / "brand" / f"{lname}.webp"
    im.save(out_p, "WEBP", quality=92, method=6)
    print(f"Brand  {lname:32s}: {im.size} ({out_p.stat().st_size // 1024} KB)")

# 4) Micro-SFX MP3s (<25 KB each) for opt-in puddle stomp & character hover reactions!
SFX_SRC = SRC_PROJ / "audio" / "sfx_mixkit"
SFX_JOBS = [
    ("stomp_splash.mp3", "splash_water_1311.wav",   "0.0", "0.85"),
    ("cartoon_splash.mp3","splash_cartoon_2884.wav","0.0", "0.80"),
    ("dino_roar.mp3",    "dino_roar_1976.wav",      "0.1", "1.10"),
    ("macaco_laugh.mp3", "monkey_laugh_100.wav",    "0.0", "0.95"),
    ("astro_whoosh.mp3", "rocket_whoosh_1714.wav",  "0.15","1.05"),
    ("uni_magic.mp3",    "magic_whoosh_2350.wav",   "0.0", "1.10"),
    ("vaca_bell.mp3",    "cowbell_1743.wav",        "0.0", "0.85"),
]
for out_mp3, src_wav, ss, dur in SFX_JOBS:
    out_p = PUB / "sfx" / out_mp3
    subprocess.run([
        "ffmpeg", "-y", "-ss", ss, "-i", str(SFX_SRC / src_wav), "-t", dur,
        "-af", "afade=t=out:st=0.55:d=0.25,volume=0.75",
        "-c:a", "libmp3lame", "-b:a", "96k", "-ar", "44100", str(out_p)
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    print(f"SFX    {out_mp3:22s}: {out_p.stat().st_size // 1024} KB")

# 5) WebVTT accessible captions track (captions-ptbr.vtt) from lyrics_parsed.json
def fmt_vtt(sec: float) -> str:
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}"

lyrics = json.loads((SRC_PROJ / "audio" / "lyrics_parsed.json").read_text(encoding="utf-8"))
vtt_lines = ["WEBVTT\n"]
idx = 1
for row in lyrics:
    txt = row["text"].strip()
    if txt.startswith("[") and txt.endswith("]"):
        continue
    st, en = float(row["start"]), float(row["end"])
    if en <= st + 0.05:
        if txt.lower() == "chap!":
            en = st + 1.2
        else:
            continue
    clean = txt.replace("Inpró Kids", "InnPro Kids").replace("Inpro Kids", "InnPro Kids")
    vtt_lines.append(f"{idx}\n{fmt_vtt(st)} --> {fmt_vtt(en)}\n{clean}\n")
    idx += 1
(PUB / "video" / "captions-ptbr.vtt").write_text("\n".join(vtt_lines), encoding="utf-8")
print(f"WebVTT captions saved ({idx-1} cues)")

# 6) High-craft WebP posters + Faststart Web-Streaming MP4 encodes for instant mobile & desktop playback!
VID_FINAL = SRC_PROJ / "ENTREGAS_FINAIS" / "03_Videos_Finais"
OMNI_SRC = VID_FINAL / "InnPro_Turma_da_Galochinha_Omni12_Karaoke_SFX_1080p.mp4"
REELS_SRC = VID_FINAL / "InnPro_Turma_da_Galochinha_Reels_9x16_Omni12_Karaoke_SFX_1080x1920.mp4"

# Extract crisp poster frames (t=7.8s on 16:9, t=7.8s on 9:16)
for vsrc, pname, w, h in [
    (OMNI_SRC, "poster-omni-16x9.webp", 1280, 720),
    (REELS_SRC, "poster-reels-9x16.webp", 720, 1280),
]:
    tmp_png = PUB / "video" / "_tmp_p.png"
    subprocess.run([
        "ffmpeg", "-y", "-ss", "7.8", "-i", str(vsrc), "-vframes", "1",
        "-vf", f"scale={w}:{h}:flags=lanczos", str(tmp_png)
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    Image.open(tmp_png).save(PUB / "video" / pname, "WEBP", quality=86, method=6)
    tmp_png.unlink(missing_ok=True)
    print(f"Poster {pname:24s}: {(PUB / 'video' / pname).stat().st_size // 1024} KB")

# Web-streaming 16:9 Omni 1.2 + Karaoke + Animal SFX (1080p CRF 24 + faststart -> ~30-42 MB for instant Wi-Fi/4G streaming!)
out_omni = PUB / "video" / "turma-galochinha-omni-karaoke.mp4"
print("\nEncoding faststart web stream (16:9 1080p Omni + Karaoke + SFX)...")
subprocess.run([
    "ffmpeg", "-y", "-i", str(OMNI_SRC),
    "-c:v", "libx264", "-preset", "fast", "-crf", "24", "-maxrate", "4500k", "-bufsize", "9000k",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
    str(out_omni)
], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
print(f"Ready: {out_omni.name} ({out_omni.stat().st_size / (1024*1024):.1f} MB)")

# Web-streaming 9:16 Reels Omni 1.2 + Karaoke + Animal SFX (~12-16 MB faststart!)
out_reels = PUB / "video" / "turma-galochinha-reels-9x16.mp4"
print("Encoding faststart web stream (9:16 Reels Omni + Karaoke + SFX)...")
subprocess.run([
    "ffmpeg", "-y", "-i", str(REELS_SRC),
    "-c:v", "libx264", "-preset", "fast", "-crf", "24", "-maxrate", "3800k", "-bufsize", "7600k",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
    str(out_reels)
], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
print(f"Ready: {out_reels.name} ({out_reels.stat().st_size / (1024*1024):.1f} MB)")
print("\nALL WEB ASSETS PREPARED!")
