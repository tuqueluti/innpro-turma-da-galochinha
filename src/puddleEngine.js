/**
 * Diegetic 2.5D -> Overhead Top-Down Water Puddle Engine.
 * - Scroll 0.00 -> 0.45: Eye-level foreshortened puddle under the 5 characters' boots.
 * - Scroll 0.45 -> 1.00: Camera tilts to 90° overhead bird's-eye view, centering the organic
 *   water puddle on screen and rendering the LIVE PLAYING VIDEO directly inside the water
 *   (zero external rectangular player box!), with real ripples, shoreline refraction,
 *   caustics, and specular water reflections flowing right over the video!
 * - On mobile portrait, automatically uses the native 9:16 vertical Omni+Karaoke video so
 *   the tall overhead puddle fills the mobile screen organically; on desktop/landscape, uses
 *   the 16:9 widescreen Omni+Karaoke video!
 */

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function createPuddleEngine(canvas, videoEl) {
  const ctx = canvas.getContext('2d', { alpha: true });
  let width = 1;
  let height = 1;
  let dpr = 1;
  let scrollP = 0;
  let posterImg = null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ripples = [];
  const droplets = [];
  const popTexts = [];

  const meadowRing = Array.from({ length: 28 }, (_, i) => {
    const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.08;
    return {
      angle,
      distMult: 1.06 + (i % 4) * 0.048,
      kind: i % 3 === 0 ? 'stone' : 'flower',
      size: 6 + (i % 5) * 2.3,
      petalColor: ['#FFFFFF', '#FFE047', '#FF85B3', '#BAE6FD'][i % 4],
    };
  });

  function setPoster(url) {
    const im = new Image();
    im.src = url;
    im.onload = () => {
      posterImg = im;
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, canvas.clientWidth || window.innerWidth);
    height = Math.max(1, canvas.clientHeight || window.innerHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function isPortraitViewport() {
    return height > width * 1.08;
  }

  /**
   * Computes organic puddle geometry across scroll 0..1.
   * At overhead peak (scroll >= 0.60), proportions match the video naturally
   * (wide pond on desktop 16:9, tall vertical lagoon on mobile portrait 9:16!)
   * so the video lives inside the water with zero rectangular box and zero cut subtitles!
   */
  function getPuddleGeometry(p = scrollP) {
    const portrait = isPortraitViewport();
    const overheadT = smoothstep(0.08, 0.62, p);
    const expandT = smoothstep(0.38, 0.86, p);
    const videoAlpha = smoothstep(0.46, 0.78, p);

    // Leave subtle clearance on the right for the Galochinha scrollbar
    const cx = portrait ? width * 0.455 : width * 0.485;
    const cy = lerp(height * (portrait ? 0.74 : 0.78), height * 0.505, overheadT);

    let rx, ry;
    if (portrait) {
      const heroRx = width * 0.44;
      const heroRy = heroRx * 0.28;
      // Overhead tall lagoon matching 9:16 vertical clip so subtitles & characters fit 100% inside the water!
      const maxH = height * 0.75;
      const maxW = (width - 58) * 0.92;
      const targetRy = Math.min(maxH * 0.5, maxW * 0.5 * (16 / 9));
      const targetRx = targetRy * (9 / 16);
      rx = lerp(heroRx, targetRx, expandT);
      ry = lerp(heroRy, targetRy, overheadT);
    } else {
      const heroRx = Math.min(width * 0.41, 560);
      const heroRy = heroRx * 0.23;
      // Overhead wide crystal pond matching 16:9 widescreen clip!
      const maxW = Math.min(width - 136, 1080);
      const maxH = (height - 124) * 0.88;
      const targetRy = Math.min(maxH * 0.5, maxW * 0.5 * (9 / 16));
      const targetRx = targetRy * (16 / 9);
      rx = lerp(heroRx, targetRx, expandT);
      ry = lerp(heroRy, targetRy, overheadT);
    }

    return { cx, cy, rx, ry, overheadT, expandT, videoAlpha, portrait };
  }

  /**
   * Gentle organic puddle contour (subtle fluid lobes so it clearly reads as a natural puddle
   * in the grass without clipping corners or karaoke subtitles of the submerged scene).
   */
  function tracePuddlePath(cx, cy, rx, ry, timeSec, scale = 1, videoAlpha = 0) {
    const steps = 96;
    const lobeAmp = lerp(1.0, 0.62, videoAlpha);
    const superPow = lerp(1.0, 0.74, videoAlpha);
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const sx = Math.sign(cosA) * Math.pow(Math.abs(cosA), superPow);
      const sy = Math.sign(sinA) * Math.pow(Math.abs(sinA), superPow);

      // Organic rain-puddle silhouette (swells gently outward at bottom center so karaoke lyrics have generous room!)
      const wobble =
        1 +
        lobeAmp * (
          0.032 * Math.cos(a * 2 - 0.8) -
          0.042 * Math.sin(a * 3 + 0.45) +
          0.022 * Math.cos(a * 5 - 0.65) +
          (reducedMotion ? 0 : 0.011 * Math.sin(a * 4 + timeSec * 2.2))
        );

      const x = cx + sx * rx * scale * wobble;
      const y = cy + sy * ry * scale * wobble;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function spawnRipple(x, y, maxR = 120, color = 'rgba(255, 255, 255, 0.78)', lineWidth = 3.2) {
    if (ripples.length > 36) ripples.shift();
    ripples.push({ x, y, r: 8, maxR, alpha: 0.92, color, lineWidth });
  }

  function spawnSplash(x, y, intensity = 1, shout = '') {
    const { overheadT } = getPuddleGeometry();
    const aspectY = lerp(0.36, 0.85, overheadT);
    spawnRipple(x, y, 95 * intensity, 'rgba(255, 255, 255, 0.88)', 3.8);
    spawnRipple(x, y, 160 * intensity, 'rgba(125, 211, 252, 0.72)', 2.5);

    if (!reducedMotion) {
      const count = Math.round(10 * intensity);
      for (let i = 0; i < count; i++) {
        if (droplets.length > 90) droplets.shift();
        const spread = (Math.random() - 0.5) * Math.PI * 1.15;
        const speed = (3.4 + Math.random() * 6.2) * intensity;
        droplets.push({
          x,
          y,
          vx: Math.sin(spread) * speed * 1.15,
          vy: -Math.abs(Math.cos(spread)) * speed * (1.25 - overheadT * 0.35) - 2.2,
          r: 3.2 + Math.random() * 4.6,
          alpha: 1,
          aspectY,
        });
      }
    }

    if (shout) {
      if (popTexts.length > 6) popTexts.shift();
      popTexts.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y - 28,
        vy: -1.4,
        text: shout,
        alpha: 1,
        scale: 0.5,
        rot: (Math.random() - 0.5) * 0.24,
      });
    }
  }

  function isPointInPuddle(px, py) {
    const { cx, cy, rx, ry } = getPuddleGeometry();
    const nx = (px - cx) / Math.max(1, rx);
    const ny = (py - cy) / Math.max(1, ry);
    return nx * nx + ny * ny <= 1.12;
  }

  let beatAccum = 0;
  let lastTs = performance.now();

  function render(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    const tSec = ts * 0.001;

    const { cx, cy, rx, ry, overheadT, videoAlpha } = getPuddleGeometry();
    const aspectY = clamp(ry / Math.max(1, rx), 0.22, 1.65);

    // 1) Clear upper sky at scroll=0, sweep emerald grass meadow up to 100% overhead!
    ctx.clearRect(0, 0, width, height);
    const grassTopY = lerp(height * 0.54, -40, smoothstep(0.03, 0.46, scrollP));
    const hillArch = lerp(34, 0, smoothstep(0.03, 0.42, scrollP));

    const meadowGrad = ctx.createRadialGradient(cx, cy, rx * 0.2, cx, cy, Math.max(width, height) * 0.88);
    meadowGrad.addColorStop(0, '#6AD93B');
    meadowGrad.addColorStop(0.58, '#46B329');
    meadowGrad.addColorStop(1, '#26781B');
    ctx.fillStyle = meadowGrad;
    ctx.beginPath();
    ctx.moveTo(0, grassTopY + hillArch);
    ctx.quadraticCurveTo(width * 0.5, grassTopY - hillArch, width, grassTopY + hillArch);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    if (overheadT > 0.05) {
      ctx.save();
      ctx.globalAlpha = 0.16 * overheadT;
      ctx.strokeStyle = '#9EF05A';
      ctx.lineWidth = 22;
      tracePuddlePath(cx, cy, rx, ry, tSec, 1.12, videoAlpha);
      ctx.stroke();
      ctx.restore();
    }

    // 2) Wet grass/mud shoreline bank around the puddle
    ctx.save();
    tracePuddlePath(cx, cy + 5 * (1 - overheadT), rx, ry, tSec, 1.038, videoAlpha);
    ctx.fillStyle = '#195E32';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#09311D';
    ctx.stroke();
    ctx.restore();

    // 3) Meadow wildflowers & pebbles hugging the puddle bank
    for (const item of meadowRing) {
      const cosA = Math.cos(item.angle);
      const sinA = Math.sin(item.angle);
      const superPow = lerp(1.0, 0.68, videoAlpha);
      const sx = Math.sign(cosA) * Math.pow(Math.abs(cosA), superPow);
      const sy = Math.sign(sinA) * Math.pow(Math.abs(sinA), superPow);
      const px = cx + sx * rx * (item.distMult + 0.03 * videoAlpha);
      const py = cy + sy * ry * (item.distMult + 0.03 * videoAlpha);
      if (py < grassTopY + 12) continue;

      ctx.save();
      const sc = lerp(0.75, 1.06, overheadT);
      ctx.translate(px, py);
      ctx.scale(sc, sc * lerp(0.65, 1, overheadT));
      if (item.kind === 'stone') {
        ctx.fillStyle = '#94A3B8';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, item.size * 1.2, item.size * 0.82, item.angle, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = item.petalColor;
        for (let k = 0; k < 5; k++) {
          const pa = (k / 5) * Math.PI * 2 + tSec * 0.25;
          ctx.beginPath();
          ctx.arc(Math.cos(pa) * item.size * 0.62, Math.sin(pa) * item.size * 0.62, item.size * 0.44, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(0, 0, item.size * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4) Main Glossy Water Puddle Interior (clipped to the organic puddle contour!)
    ctx.save();
    tracePuddlePath(cx, cy, rx, ry, tSec, 1.0, videoAlpha);
    const waterGrad = ctx.createRadialGradient(
      cx - rx * 0.16,
      cy - ry * 0.22,
      rx * 0.08,
      cx,
      cy,
      Math.max(rx, ry) * 1.08
    );
    waterGrad.addColorStop(0, '#7CE2FF');
    waterGrad.addColorStop(0.48, '#20A4F3');
    waterGrad.addColorStop(0.86, '#0273B8');
    waterGrad.addColorStop(1, '#043F6E');
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Clip EVERYTHING below directly inside the puddle water!
    ctx.clip();

    // 4A) DIEGETIC SUBMERGED VIDEO SURFACE: Draw the live playing video directly inside the puddle!
    if (videoAlpha > 0.01) {
      const hasVideoFrame = videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0;
      const srcMedia = hasVideoFrame ? videoEl : posterImg;
      if (srcMedia) {
        const mediaW = hasVideoFrame ? videoEl.videoWidth : srcMedia.naturalWidth || 1280;
        const mediaH = hasVideoFrame ? videoEl.videoHeight : srcMedia.naturalHeight || 720;
        const puddleW = rx * 2.10;
        const puddleH = ry * 2.10;

        // Scale to fill 100% of the wobbling puddle contour while keeping bottom karaoke lyrics comfortably inside!
        const settleZoom = lerp(1.08, 1.0, videoAlpha) + (reducedMotion ? 0 : Math.sin(tSec * 1.7) * 0.005);
        const scale = Math.max(puddleW / mediaW, puddleH / mediaH) * settleZoom;
        const drawW = mediaW * scale;
        const drawH = mediaH * scale;

        ctx.save();
        ctx.globalAlpha = videoAlpha * 0.95;
        ctx.drawImage(srcMedia, cx - drawW * 0.5, cy - drawH * 0.5 - ry * 0.045, drawW, drawH);
        ctx.restore();

        // Subtle crystal-blue water tint + diagonal drifting sky reflection sheen so it reads as submerged in water!
        ctx.save();
        const sheenShift = reducedMotion ? 0 : Math.sin(tSec * 0.65) * rx * 0.32;
        const sheenGrad = ctx.createLinearGradient(
          cx - rx + sheenShift,
          cy - ry,
          cx + rx + sheenShift,
          cy + ry
        );
        sheenGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.10)');
        sheenGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.11)');
        sheenGrad.addColorStop(0.52, 'rgba(14, 165, 233, 0.03)');
        sheenGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.08)');
        sheenGrad.addColorStop(1.0, 'rgba(3, 105, 161, 0.14)');
        ctx.globalAlpha = videoAlpha;
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(cx - rx * 1.15, cy - ry * 1.15, rx * 2.3, ry * 2.3);
        ctx.restore();

        // Feathered deep-water shoreline refraction so the video melts organically into the puddle bank!
        ctx.save();
        tracePuddlePath(cx, cy, rx, ry, tSec, 1.015, videoAlpha);
        ctx.lineWidth = Math.max(20, Math.min(rx, ry) * 0.10);
        ctx.strokeStyle = 'rgba(4, 58, 102, 0.55)';
        ctx.stroke();

        tracePuddlePath(cx, cy, rx, ry, tSec, 0.985, videoAlpha);
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.44)';
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4B) Living Water Surface Glints, Sky Cloud Reflections & Caustics flowing OVER the puddle/video!
    const glintOpacity = lerp(0.22, 0.08, videoAlpha);
    ctx.fillStyle = `rgba(255, 255, 255, ${glintOpacity.toFixed(3)})`;
    const drift1 = reducedMotion ? 0 : Math.sin(tSec * 0.55) * rx * 0.18;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.28 + drift1, cy - ry * 0.30, rx * 0.26, ry * 0.12, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Specular shoreline caustic arcs
    ctx.strokeStyle = `rgba(224, 248, 255, ${lerp(0.38, 0.22, videoAlpha).toFixed(3)})`;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    for (let c = 0; c < 4; c++) {
      const ang = tSec * (reducedMotion ? 0 : 0.32) + c * 1.57;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.88, ry * 0.88, 0, ang, ang + 0.42);
      ctx.stroke();
    }

    // Subtle 132.1 BPM shoreline water pulse while video plays in the water
    const isPlaying = videoEl && !videoEl.paused && videoAlpha > 0.5;
    if (!reducedMotion && isPlaying) {
      beatAccum += dt;
      if (beatAccum >= (60 / 132.1) * 2) {
        beatAccum = 0;
        spawnRipple(cx, cy, Math.max(rx, ry) * 0.98, 'rgba(186, 235, 255, 0.28)', 2.2);
      }
    }

    // 4C) Interactive Concentric Water Ripples (render right OVER the video when touching/moving on the puddle!)
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += dt * (120 + rp.maxR * 0.55);
      rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.alpha <= 0.02) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = rp.alpha * lerp(1.0, 0.72, videoAlpha);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = rp.lineWidth;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * clamp(aspectY, 0.35, 1.15), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // end puddle interior clip

    // Crisp cartoon puddle rim stroke
    ctx.save();
    tracePuddlePath(cx, cy, rx, ry, tSec, 1.0, videoAlpha);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#053B66';
    ctx.stroke();
    ctx.restore();

    // 5) Flying water droplets above puddle
    for (let i = droplets.length - 1; i >= 0; i--) {
      const d = droplets[i];
      d.x += d.vx * (dt * 60);
      d.y += d.vy * (dt * 60);
      d.vy += 0.36 * (dt * 60);
      d.alpha -= 0.024 * (dt * 60);
      if (d.alpha <= 0.02) {
        droplets.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = clamp(d.alpha, 0, 1);
      ctx.fillStyle = '#E0F7FF';
      ctx.strokeStyle = '#026AA7';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 6) Comic "CHAP!" splash popups
    for (let i = popTexts.length - 1; i >= 0; i--) {
      const pt = popTexts[i];
      pt.y += pt.vy * (dt * 60);
      pt.scale = Math.min(1.08, pt.scale + 0.08 * (dt * 60));
      pt.alpha -= 0.022 * (dt * 60);
      if (pt.alpha <= 0.02) {
        popTexts.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = clamp(pt.alpha, 0, 1);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.scale(pt.scale, pt.scale);
      ctx.font = '900 28px "Fredoka", "Nunito", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#062C49';
      ctx.strokeText(pt.text, 0, 0);
      ctx.fillStyle = '#FFE047';
      ctx.fillText(pt.text, 0, 0);
      ctx.restore();
    }

    requestAnimationFrame(render);
  }

  window.addEventListener('resize', resize, { passive: true });
  if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas.parentElement);
  }
  resize();
  requestAnimationFrame(render);

  return {
    setScrollProgress(p) {
      scrollP = clamp(p, 0, 1);
    },
    setPoster,
    getPuddleGeometry,
    isPointInPuddle,
    isPortraitViewport,
    spawnRipple,
    spawnSplash,
  };
}
