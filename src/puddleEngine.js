/**
 * Interactive 2.5D -> Overhead Top-Down Water Puddle Engine.
 * Smoothly morphs camera angle from eye-level park puddle (scroll 0)
 * to 90-degree bird's-eye overhead pool centered on screen (scroll 0.55..1.0),
 * with real-time ripples, flying droplets, and "CHAP!" splash callouts.
 */

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function createPuddleEngine(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  let width = 1;
  let height = 1;
  let dpr = 1;
  let scrollP = 0; // 0 (hero eye-level) -> 1 (overhead centered player)
  let videoPlaying = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ripples = [];
  const droplets = [];
  const popTexts = [];

  // Deterministic decorative meadow flowers & smooth river pebbles around the puddle rim
  const meadowRing = Array.from({ length: 26 }, (_, i) => {
    const angle = (i / 26) * Math.PI * 2 + (i % 3) * 0.09;
    return {
      angle,
      distMult: 1.07 + (i % 4) * 0.055,
      kind: i % 3 === 0 ? 'stone' : 'flower',
      size: 6 + (i % 5) * 2.4,
      petalColor: ['#FFFFFF', '#FFE047', '#FF85B3', '#BAE6FD'][i % 4],
    };
  });

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, canvas.clientWidth || window.innerWidth);
    height = Math.max(1, canvas.clientHeight || window.innerHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Computes current puddle center & radii for scroll progress p (0..1)
   */
  function getPuddleGeometry(p = scrollP) {
    const isPortrait = height > width;
    const overheadT = smoothstep(0.08, 0.64, p);
    const expandT = smoothstep(0.45, 0.92, p);

    const cx = width * 0.5;
    // Moves from lower park ground (78% vh) up to dead center of viewport (52% vh)
    const cy = lerp(height * (isPortrait ? 0.75 : 0.78), height * 0.52, overheadT);

    const baseRx = isPortrait ? width * 0.44 : Math.min(width * 0.41, 560);
    const topRx = isPortrait ? width * 0.47 : Math.min(width * 0.46, 680);
    const rx = lerp(baseRx, topRx, expandT);

    // Eye-level foreshortened ellipse (~0.25 ratio) -> overhead round organic pool (~0.76-0.86 ratio)
    const eyeAspect = isPortrait ? 0.28 : 0.23;
    const overheadAspect = isPortrait ? 0.92 : 0.64;
    const ry = rx * lerp(eyeAspect, overheadAspect, overheadT);

    return { cx, cy, rx, ry, overheadT, expandT };
  }

  /**
   * Traces an organic multi-lobed cartoon water puddle silhouette
   */
  function tracePuddlePath(cx, cy, rx, ry, timeSec, scale = 1) {
    const steps = 64;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wobble =
        1 +
        0.055 * Math.sin(a * 3 + 0.4) +
        0.036 * Math.cos(a * 5 - 0.8) +
        (reducedMotion ? 0 : 0.012 * Math.sin(a * 4 + timeSec * 1.9));
      const x = cx + Math.cos(a) * rx * scale * wobble;
      const y = cy + Math.sin(a) * ry * scale * wobble;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function spawnRipple(x, y, maxR = 110, color = 'rgba(255, 255, 255, 0.78)', lineWidth = 3.2) {
    if (ripples.length > 36) ripples.shift();
    ripples.push({
      x,
      y,
      r: 8,
      maxR,
      alpha: 0.92,
      color,
      lineWidth,
    });
  }

  function spawnSplash(x, y, intensity = 1, shout = '') {
    const { overheadT } = getPuddleGeometry();
    const aspectY = lerp(0.36, 0.88, overheadT);
    spawnRipple(x, y, 95 * intensity, 'rgba(255, 255, 255, 0.88)', 3.8);
    spawnRipple(x, y, 155 * intensity, 'rgba(125, 211, 252, 0.72)', 2.4);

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

  let beatAccum = 0;
  let lastTs = performance.now();

  function render(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    const tSec = ts * 0.001;

    const { cx, cy, rx, ry, overheadT } = getPuddleGeometry();
    const aspectY = clamp(ry / Math.max(1, rx), 0.22, 0.96);

    // 1) Clear upper sky so blue sky, sun, clouds & rainbow shine at scroll=0, then sweep grass up to 100% overhead!
    ctx.clearRect(0, 0, width, height);
    const grassTopY = lerp(height * 0.54, -40, smoothstep(0.03, 0.46, scrollP));
    const hillArch = lerp(34, 0, smoothstep(0.03, 0.42, scrollP));

    const meadowGrad = ctx.createRadialGradient(cx, cy, rx * 0.2, cx, cy, Math.max(width, height) * 0.85);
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

    // Subtle sunlit grass rings in overhead view
    if (overheadT > 0.05) {
      ctx.save();
      ctx.globalAlpha = 0.16 * overheadT;
      ctx.strokeStyle = '#9EF05A';
      ctx.lineWidth = 22;
      tracePuddlePath(cx, cy, rx, ry, tSec, 1.16);
      ctx.stroke();
      ctx.restore();
    }

    // 2) Wet grass / mud outer rim bank of the puddle (bold cartoon outline matching Turma da Galochinha art style!)
    ctx.save();
    tracePuddlePath(cx, cy + 5 * (1 - overheadT), rx, ry, tSec, 1.045);
    ctx.fillStyle = '#1D6B3A';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0A3622';
    ctx.stroke();
    ctx.restore();

    // 3) Decorative meadow flowers & smooth pebbles around the puddle perimeter
    for (const item of meadowRing) {
      const wob = 1 + 0.04 * Math.sin(item.angle * 3 + 0.4);
      const px = cx + Math.cos(item.angle) * rx * item.distMult * wob;
      const py = cy + Math.sin(item.angle) * ry * item.distMult * wob;
      if (py < grassTopY + 12) continue;

      ctx.save();
      const sc = lerp(0.75, 1.08, overheadT);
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

    // 4) Main Glossy Water Puddle Body (clipped for interior sky reflections, caustics & wave ripples!)
    ctx.save();
    tracePuddlePath(cx, cy, rx, ry, tSec, 1.0);
    const waterGrad = ctx.createRadialGradient(
      cx - rx * 0.16,
      cy - ry * 0.22,
      rx * 0.08,
      cx,
      cy,
      Math.max(rx, ry) * 1.05
    );
    waterGrad.addColorStop(0, '#7CE2FF');
    waterGrad.addColorStop(0.48, '#20A4F3');
    waterGrad.addColorStop(0.86, '#0273B8');
    waterGrad.addColorStop(1, '#054A80');
    ctx.fillStyle = waterGrad;
    ctx.fill();

    // Clip inside puddle
    ctx.clip();

    // Inner depth rim shadow
    tracePuddlePath(cx, cy + 6, rx, ry, tSec, 0.96);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Soft reflected clouds & sunlight glints drifting across the water surface
    ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
    const drift1 = reducedMotion ? 0 : Math.sin(tSec * 0.45) * rx * 0.18;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.28 + drift1, cy - ry * 0.22, rx * 0.26, ry * 0.16, -0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.30 - drift1 * 0.7, cy + ry * 0.24, rx * 0.22, ry * 0.13, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Animated caustic sparkle arcs
    ctx.strokeStyle = 'rgba(224, 248, 255, 0.36)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let c = 0; c < 4; c++) {
      const ang = tSec * (reducedMotion ? 0 : 0.35) + c * 1.57;
      ctx.beginPath();
      ctx.arc(cx, cy, rx * (0.34 + c * 0.14), ang, ang + 0.65);
      ctx.stroke();
    }

    // Pulse rhythmic 132.1 BPM ripples from center when video player is visible or playing!
    if (!reducedMotion && (scrollP > 0.62 || videoPlaying)) {
      beatAccum += dt;
      const period = videoPlaying ? 60 / 132.1 : 1.35;
      if (beatAccum >= period) {
        beatAccum = 0;
        spawnRipple(
          cx,
          cy,
          Math.max(rx, ry) * 0.92,
          videoPlaying ? 'rgba(255, 224, 71, 0.52)' : 'rgba(186, 235, 255, 0.45)',
          videoPlaying ? 3.2 : 2.2
        );
      }
    }

    // Update & render concentric water ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += dt * (115 + rp.maxR * 0.55);
      rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.alpha <= 0.02) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = rp.alpha;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = rp.lineWidth;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * aspectY, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // end puddle clip

    // Crisp cartoon specular rim outline on puddle
    ctx.save();
    tracePuddlePath(cx, cy, rx, ry, tSec, 1.0);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#053B66';
    ctx.stroke();
    ctx.restore();

    // 5) Render flying crystal water droplets above puddle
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

    // 6) Render comic "CHAP!" splash text bursts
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
  resize();
  requestAnimationFrame(render);

  return {
    setScrollProgress(p) {
      scrollP = clamp(p, 0, 1);
    },
    setVideoPlaying(playing) {
      videoPlaying = Boolean(playing);
    },
    getPuddleGeometry,
    spawnRipple,
    spawnSplash,
  };
}
