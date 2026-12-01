/**
 * Turma da Galochinha — Main Interactive Coordinator
 * 1) Staggered puddle-jump entrance of all 5 official characters
 * 2) Mouse hover & touch proximity reactions (pose swap, spring jump, tilt, puddle splash)
 * 3) Signature "Botinha que Pisa" custom scrollbar + stomp button (click to stomp & scroll, drag 1:1)
 * 4) Scroll-driven camera transition: characters hop outward -> top-down puddle centers -> liquid player emerges
 * 5) Accessible custom video player (Omni 1.2 + Karaoke 16:9 & Reels 9:16 switcher)
 */

import { createPuddleEngine } from './puddleEngine.js';
import { createSfxManager } from './sfxManager.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

const sfx = createSfxManager();
const canvas = document.getElementById('puddle-canvas');
const puddle = createPuddleEngine(canvas);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ================= HEADER SOUND & JUMP CONTROLS ================= */
const sfxToggleBtn = document.getElementById('sfx-toggle');
const sfxIcon = document.getElementById('sfx-icon');
const jumpVideoBtn = document.getElementById('jump-to-video');
const journeySection = document.getElementById('puddle-journey');

function syncSfxUi() {
  const on = sfx.isEnabled();
  sfxToggleBtn.setAttribute('aria-pressed', String(on));
  sfxIcon.textContent = on ? '🔊' : '🔇';
}
syncSfxUi();

sfxToggleBtn.addEventListener('click', () => {
  const next = sfx.setEnabled(!sfx.isEnabled());
  syncSfxUi();
  if (next) sfx.play('splash', 0);
});

function getJourneyMaxScroll() {
  return Math.max(1, journeySection.offsetHeight - window.innerHeight);
}

function scrollToJourneyProgress(targetP, behavior = 'smooth') {
  const top = journeySection.offsetTop + clamp(targetP, 0, 1) * getJourneyMaxScroll();
  window.scrollTo({ top, behavior: reducedMotion ? 'auto' : behavior });
}

jumpVideoBtn.addEventListener('click', () => {
  triggerBootStompVisual();
  scrollToJourneyProgress(0.95, 'smooth');
});

/* ================= 5 CHARACTERS: ENTRANCE, POINTER REACTION & DEPARTURE ================= */
const CHAR_CONFIG = [
  {
    id: 'unicornio',
    idleSrc: './sprites/unicornio_idle.webp',
    jumpSrc: './sprites/unicornio_jump.webp',
    slotX: -0.34,
    slotY: -0.02,
    exitDir: -1.35,
    enterDelay: 0.12,
    enterFromX: -260,
    phase: 0.0,
    z: 18,
  },
  {
    id: 'macaco',
    idleSrc: './sprites/macaco_idle.webp',
    jumpSrc: './sprites/macaco_jump.webp',
    slotX: -0.18,
    slotY: 0.03,
    exitDir: -1.08,
    enterDelay: 0.26,
    enterFromX: -180,
    phase: 1.3,
    z: 20,
  },
  {
    id: 'astronauta',
    idleSrc: './sprites/astro_idle.webp',
    jumpSrc: './sprites/astro_jump.webp',
    slotX: 0.0,
    slotY: 0.06,
    exitDir: 0.0, // leaps forward/upward waving!
    enterDelay: 0.02,
    enterFromX: 0,
    phase: 2.4,
    z: 24,
  },
  {
    id: 'dino',
    idleSrc: './sprites/dino_idle.webp',
    jumpSrc: './sprites/dino_jump.webp',
    slotX: 0.19,
    slotY: 0.03,
    exitDir: 1.08,
    enterDelay: 0.38,
    enterFromX: 180,
    phase: 3.7,
    z: 20,
  },
  {
    id: 'vaquinha',
    idleSrc: './sprites/vaquinha_idle.webp',
    jumpSrc: './sprites/vaquinha_jump.webp',
    slotX: 0.35,
    slotY: -0.02,
    exitDir: 1.35,
    enterDelay: 0.50,
    enterFromX: 260,
    phase: 5.0,
    z: 18,
  },
];

// Preload jump poses so hover/tap swaps in 0ms with zero flicker
for (const c of CHAR_CONFIG) {
  const pre = new Image();
  pre.src = c.jumpSrc;
}

const actors = CHAR_CONFIG.map((cfg) => {
  const el = document.querySelector(`.char-actor[data-char="${cfg.id}"]`);
  const img = el.querySelector('img');
  el.style.zIndex = String(cfg.z);
  return {
    ...cfg,
    el,
    img,
    landed: reducedMotion,
    jumpOffset: 0,
    jumpVel: 0,
    tilt: 0,
    targetTilt: 0,
    excitedUntil: 0,
    lastReactTs: 0,
    screenX: 0,
    screenY: 0,
  };
});

function exciteCharacter(actor, pointerX = null, shout = 'CHAP!') {
  const now = performance.now();
  if (now - actor.lastReactTs < 340) return;
  actor.lastReactTs = now;
  actor.excitedUntil = now + 780;

  if (!reducedMotion) {
    actor.jumpVel = -14.5;
    if (pointerX !== null) {
      const dir = pointerX < actor.screenX ? 1 : -1;
      actor.targetTilt = dir * 8.5;
    } else {
      actor.targetTilt = (Math.random() - 0.5) * 12;
    }
  }

  actor.img.src = actor.jumpSrc;
  actor.el.classList.add('is-excited');

  puddle.spawnSplash(actor.screenX, actor.screenY, 1.05, shout);
  sfx.play(actor.id, 360);
}

// Direct click/tap or pointerenter on any character
for (const actor of actors) {
  actor.el.addEventListener('pointerenter', (e) => {
    if (scrollProgress < 0.38) exciteCharacter(actor, e.clientX, 'CHAP!');
  });
  actor.el.addEventListener('pointerdown', (e) => {
    if (scrollProgress < 0.42) exciteCharacter(actor, e.clientX, 'CHAP!');
  });
}

// Continuous pointer proximity reaction across hero & water puddle ripples!
let lastRippleMoveTs = 0;
const stickyViewport = document.getElementById('sticky-viewport');

stickyViewport.addEventListener('pointermove', (e) => {
  const now = performance.now();
  const px = e.clientX;
  const py = e.clientY;

  // Spawn delicate water ripples when gliding mouse/finger over the puddle
  if (now - lastRippleMoveTs > 65) {
    const g = puddle.getPuddleGeometry();
    const normDx = (px - g.cx) / Math.max(1, g.rx);
    const normDy = (py - g.cy) / Math.max(1, g.ry);
    if (normDx * normDx + normDy * normDy <= 1.05) {
      puddle.spawnRipple(px, py, 64, 'rgba(224, 248, 255, 0.58)', 2.0);
      lastRippleMoveTs = now;
    }
  }

  if (scrollProgress > 0.36) return;

  // Proximity magnetic lean & playful jump when passing mouse/finger near characters
  for (const actor of actors) {
    const dx = px - actor.screenX;
    const dy = py - (actor.screenY - 85);
    const dist = Math.hypot(dx, dy);
    if (dist < 105) {
      exciteCharacter(actor, px, '');
    } else if (dist < 220 && !reducedMotion) {
      actor.targetTilt = clamp((dx / 220) * 9, -9, 9);
    } else if (now > actor.excitedUntil) {
      actor.targetTilt = 0;
    }
  }
}, { passive: true });

/* ================= SCROLL STATE & CAMERA RIG ================= */
const skyBackdrop = document.getElementById('sky-backdrop');
const heroCopy = document.getElementById('hero-copy');
const stompCta = document.getElementById('stomp-cta');
const altitudeTag = document.getElementById('camera-altitude-tag');
const playerWrap = document.getElementById('liquid-player-wrap');

let scrollProgress = 0; // 0..1 inside #puddle-journey
let pageScrollProgress = 0; // 0..1 across entire document (for boot scrollbar)

function updateScrollMetrics() {
  const scrollY = window.scrollY || window.pageYOffset || 0;
  const journeyMax = getJourneyMaxScroll();
  scrollProgress = clamp((scrollY - journeySection.offsetTop) / journeyMax, 0, 1);

  const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  pageScrollProgress = clamp(scrollY / docMax, 0, 1);

  puddle.setScrollProgress(scrollProgress);
  updateBootScrollbarVisual(pageScrollProgress);
}

window.addEventListener('scroll', updateScrollMetrics, { passive: true });
window.addEventListener('resize', updateScrollMetrics, { passive: true });

/* ================= SIGNATURE MOVE: BOTINHA SCROLLBAR & STOMP ================= */
const bootTrack = document.getElementById('boot-track');
const bootThumb = document.getElementById('boot-thumb');
const bootThumbImg = document.getElementById('boot-thumb-img');
const stompCtaBoot = document.getElementById('stomp-cta-boot');
const timelineBoot = document.getElementById('timeline-boot');
const bootProgressFill = document.getElementById('boot-progress-fill');
const bootFootprints = document.getElementById('boot-footprints');

let lastFootprintPct = -10;

function updateBootScrollbarVisual(docP) {
  const pct = clamp(docP * 100, 0, 100);
  bootProgressFill.style.height = `${pct.toFixed(1)}%`;
  // Keep thumb neatly within top/bottom ends of the track
  const thumbTopPct = lerp(4, 92, docP);
  const wobbleDeg = reducedMotion ? 0 : Math.sin(docP * Math.PI * 18) * 10;
  bootThumb.style.top = `${thumbTopPct.toFixed(2)}%`;
  bootThumb.style.setProperty('--boot-wobble', `${wobbleDeg.toFixed(1)}deg`);

  // Stamp cute wet boot-print droplets along the track as you scroll!
  if (Math.abs(pct - lastFootprintPct) > 8.5) {
    lastFootprintPct = pct;
    const dot = document.createElement('span');
    dot.className = 'boot-print-dot';
    dot.style.top = `${thumbTopPct}%`;
    bootFootprints.appendChild(dot);
    if (bootFootprints.children.length > 9) {
      bootFootprints.removeChild(bootFootprints.firstChild);
    }
  }
}

function triggerBootStompVisual() {
  bootThumb.classList.remove('is-stomping');
  stompCta.classList.remove('is-stomping');
  // Force reflow so rapid clicks re-trigger stomp squash-and-stretch cleanly
  void bootThumb.offsetWidth;
  bootThumb.classList.add('is-stomping');
  stompCta.classList.add('is-stomping');

  const g = puddle.getPuddleGeometry();
  puddle.spawnSplash(g.cx, g.cy, 1.45, 'CHAP!');
  sfx.play('stomp', 120);
}

// Dragging vs Clicking the Boot Thumb on the right scrollbar!
let dragState = null;

bootThumb.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  bootThumb.setPointerCapture(e.pointerId);
  dragState = {
    pointerId: e.pointerId,
    startY: e.clientY,
    moved: false,
  };
});

bootThumb.addEventListener('pointermove', (e) => {
  if (!dragState || e.pointerId !== dragState.pointerId) return;
  if (Math.abs(e.clientY - dragState.startY) > 6) {
    dragState.moved = true;
  }
  if (dragState.moved) {
    const rect = bootTrack.getBoundingClientRect();
    const ratio = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: ratio * docMax, behavior: 'auto' });
  }
});

function finishBootPointer(e) {
  if (!dragState || e.pointerId !== dragState.pointerId) return;
  const wasDrag = dragState.moved;
  dragState = null;
  if (!wasDrag) {
    // Pure click/tap on the boot -> STOMP & advance scroll step-by-step into the puddle player!
    triggerBootStompVisual();
    if (scrollProgress < 0.45) {
      scrollToJourneyProgress(0.52, 'smooth');
    } else if (scrollProgress < 0.90) {
      scrollToJourneyProgress(0.96, 'smooth');
    } else {
      scrollToJourneyProgress(0.0, 'smooth');
    }
  }
}

bootThumb.addEventListener('pointerup', finishBootPointer);
bootThumb.addEventListener('pointercancel', finishBootPointer);

// Clicking anywhere on the boot track jumps & stomps there
bootTrack.addEventListener('click', (e) => {
  if (e.target === bootThumb || bootThumb.contains(e.target)) return;
  const rect = bootTrack.getBoundingClientRect();
  const ratio = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
  const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  triggerBootStompVisual();
  window.scrollTo({ top: ratio * docMax, behavior: reducedMotion ? 'auto' : 'smooth' });
});

// Floating Hero "PISAR NA POÇA!" button
stompCta.addEventListener('click', () => {
  triggerBootStompVisual();
  const nextP = scrollProgress < 0.42 ? 0.54 : 0.96;
  scrollToJourneyProgress(nextP, 'smooth');
});

// Boot Color Selector (both right-rail dots AND closing showcase cards!)
function setEquippedBoot(bootSrc, colorName) {
  bootThumbImg.src = bootSrc;
  stompCtaBoot.src = bootSrc;
  timelineBoot.src = bootSrc;

  document.querySelectorAll('.color-dot').forEach((d) => {
    d.classList.toggle('is-active', d.dataset.color === colorName);
  });
  document.querySelectorAll('.boot-card').forEach((card) => {
    card.classList.toggle('is-selected', card.dataset.bootCard === colorName);
  });
  triggerBootStompVisual();
}

document.querySelectorAll('.color-dot').forEach((dot) => {
  dot.addEventListener('click', () => {
    setEquippedBoot(dot.dataset.boot, dot.dataset.color);
  });
});

document.querySelectorAll('.boot-card').forEach((card) => {
  card.addEventListener('click', () => {
    card.classList.remove('is-stomping');
    void card.offsetWidth;
    card.classList.add('is-stomping');
    setEquippedBoot(card.dataset.bootSrc, card.dataset.bootCard);
  });
});

/* ================= MAIN 60FPS ANIMATION LOOP ================= */
const startTimeSec = performance.now() * 0.001;

function tick(nowMs) {
  const nowSec = nowMs * 0.001;
  const elapsed = nowSec - startTimeSec;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isMobile = vw <= 768;

  // 1) Sky & Horizon tilts/pans upward out of frame as camera pitches to 90° top-down view!
  const skyOutT = smoothstep(0.04, 0.50, scrollProgress);
  skyBackdrop.style.transform = `translate3d(0, ${(-skyOutT * 108).toFixed(2)}%, 0) scale(${(1 + skyOutT * 0.08).toFixed(3)})`;
  skyBackdrop.style.opacity = (1 - smoothstep(0.32, 0.52, scrollProgress)).toFixed(3);

  // 2) Hero Title & Subtitle lift cleanly upward
  const copyOutT = smoothstep(0.02, 0.30, scrollProgress);
  heroCopy.style.transform = `translate3d(-50%, ${(-copyOutT * 90).toFixed(1)}px, 0) scale(${(1 - copyOutT * 0.12).toFixed(3)})`;
  heroCopy.style.opacity = (1 - copyOutT).toFixed(3);

  // 3) Floating Stomp CTA fades away once inside the player
  const ctaOut = smoothstep(0.54, 0.72, scrollProgress);
  stompCta.style.opacity = (1 - ctaOut).toFixed(3);
  stompCta.style.pointerEvents = ctaOut > 0.8 ? 'none' : 'auto';

  // 4) Mid-Transition Overhead Altitude Tag ("MERGULHANDO NA POÇA D'ÁGUA...")
  const tagIn = smoothstep(0.30, 0.42, scrollProgress);
  const tagOut = smoothstep(0.56, 0.68, scrollProgress);
  const tagOp = tagIn * (1 - tagOut);
  altitudeTag.style.opacity = tagOp.toFixed(3);
  altitudeTag.style.transform = `translate3d(-50%, -50%, 0) scale(${lerp(0.86, 1.06, tagIn).toFixed(3)})`;

  // 5) Liquid Video Player emerges right out of the center of the overhead puddle!
  const playerIn = smoothstep(0.62, 0.90, scrollProgress);
  playerWrap.style.opacity = playerIn.toFixed(3);
  playerWrap.style.transform = `translate3d(0, ${lerp(44, 0, playerIn).toFixed(1)}px, 0) scale(${lerp(0.62, 1.0, playerIn).toFixed(3)})`;
  playerWrap.classList.toggle('is-interactive', playerIn > 0.55);

  // 6) Update all 5 characters: Opening Puddle-Jump Entrance + Idle Bounce + Pointer Physics + Scroll Departure!
  const g = puddle.getPuddleGeometry();
  const spreadW = isMobile ? (vw - 48) * 0.84 : Math.min(vw * 0.80, 1060);
  const centerShiftX = isMobile ? -14 : 0;
  const departT = smoothstep(0.05, 0.44, scrollProgress);

  for (const actor of actors) {
    // Opening staggered hop-in entrance
    const entElapsed = elapsed - actor.enterDelay;
    let entP = reducedMotion ? 1 : clamp(entElapsed / 0.72, 0, 1);
    const easeEnt = 1 - Math.pow(1 - entP, 3);
    const enterArcY = reducedMotion ? 0 : -Math.sin(entP * Math.PI) * 135;
    const enterOffX = (1 - easeEnt) * actor.enterFromX;

    if (!actor.landed && entP >= 0.98) {
      actor.landed = true;
      puddle.spawnSplash(
        vw * 0.5 + actor.slotX * spreadW,
        g.cy + actor.slotY * vh,
        1.1,
        actor.id === 'astronauta' ? 'CHAP!' : ''
      );
    }

    // Spring physics for hover/tap jumps
    if (!reducedMotion) {
      actor.jumpOffset += actor.jumpVel;
      actor.jumpVel += 0.92; // gravity
      if (actor.jumpOffset > 0) {
        if (actor.jumpVel > 4.5) {
          puddle.spawnRipple(actor.screenX, actor.screenY, 78, 'rgba(255, 255, 255, 0.72)', 2.4);
        }
        actor.jumpOffset = 0;
        actor.jumpVel = 0;
      }
      actor.tilt = lerp(actor.tilt, actor.targetTilt, 0.18);
    }

    // Return to idle pose after excitement window
    if (nowMs > actor.excitedUntil && actor.el.classList.contains('is-excited')) {
      actor.el.classList.remove('is-excited');
      actor.img.src = actor.idleSrc;
      actor.targetTilt = 0;
    }

    // Gentle rhythmic 132.1 BPM puddle bounce while on screen
    const idleBob = reducedMotion ? 0 : Math.abs(Math.sin(nowSec * 4.6 + actor.phase)) * -10 * (1 - departT);

    // Scroll departure trajectory: characters hop outward left & right clearing the overhead puddle!
    const hopOutArc = reducedMotion ? 0 : Math.abs(Math.sin(departT * Math.PI * 3.5)) * -34 * departT;
    let exitX = actor.exitDir * (vw * 0.62) * departT;
    let exitY = -departT * vh * 0.14 + hopOutArc;
    if (actor.id === 'astronauta') {
      // Lead astronaut waves & hops upward/outward cleanly
      exitX = 0;
      exitY = -departT * vh * 0.62 + hopOutArc;
    }

    const baseX = vw * 0.5 + centerShiftX + actor.slotX * spreadW;
    const baseY = g.cy + actor.slotY * vh;

    const x = baseX + enterOffX + exitX;
    const y = baseY + enterArcY + idleBob + actor.jumpOffset + exitY;
    actor.screenX = x;
    actor.screenY = baseY;

    const charScale = lerp(1, 0.68, departT) * clamp(entP * 1.35, 0, 1);
    const charOp = clamp(entP * 2.2, 0, 1) * (1 - smoothstep(0.28, 0.44, scrollProgress));
    const exitTilt = actor.exitDir * departT * 16;

    actor.el.style.opacity = charOp.toFixed(3);
    actor.el.style.pointerEvents = charOp < 0.25 ? 'none' : 'auto';
    actor.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -90%) rotate(${(actor.tilt + exitTilt).toFixed(1)}deg) scale(${charScale.toFixed(3)})`;
  }

  requestAnimationFrame(tick);
}

updateScrollMetrics();
requestAnimationFrame(tick);

/* ================= CUSTOM ACCESSIBLE LIQUID VIDEO PLAYER ================= */
const video = document.getElementById('main-video');
const videoStage = document.getElementById('video-stage');
const playerCard = document.getElementById('liquid-player-card');
const bigPlayBtn = document.getElementById('big-play-btn');
const ctrlPlay = document.getElementById('ctrl-play');
const ctrlPlayIcon = document.getElementById('ctrl-play-icon');
const ctrlSeek = document.getElementById('ctrl-seek');
const timelineFill = document.getElementById('timeline-fill');
const ctrlTime = document.getElementById('ctrl-time');
const ctrlMute = document.getElementById('ctrl-mute');
const ctrlMuteIcon = document.getElementById('ctrl-mute-icon');
const ctrlFullscreen = document.getElementById('ctrl-fullscreen');

const VIDEO_SOURCES = {
  '16x9': {
    src: './video/turma-galochinha-omni-karaoke.mp4',
    poster: './video/poster-omni-16x9.webp',
    fallbackDur: '3:33',
  },
  '9x16': {
    src: './video/turma-galochinha-reels-9x16.mp4',
    poster: './video/poster-reels-9x16.webp',
    fallbackDur: '1:08',
  },
};

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function togglePlay() {
  if (video.paused || video.ended) {
    video.muted = false;
    syncMuteUi();
    video.play().catch(() => {});
    const g = puddle.getPuddleGeometry();
    puddle.spawnSplash(g.cx, g.cy, 1.3, 'CHAP!');
  } else {
    video.pause();
  }
}

bigPlayBtn.addEventListener('click', togglePlay);
ctrlPlay.addEventListener('click', togglePlay);
video.addEventListener('click', togglePlay);

video.addEventListener('play', () => {
  bigPlayBtn.classList.add('is-hidden');
  ctrlPlayIcon.textContent = '⏸';
  puddle.setVideoPlaying(true);
});

video.addEventListener('pause', () => {
  bigPlayBtn.classList.remove('is-hidden');
  ctrlPlayIcon.textContent = '▶';
  puddle.setVideoPlaying(false);
});

video.addEventListener('ended', () => {
  bigPlayBtn.classList.remove('is-hidden');
  ctrlPlayIcon.textContent = '↺';
  puddle.setVideoPlaying(false);
});

function updateTimelineUi() {
  const dur = video.duration;
  const cur = video.currentTime || 0;
  if (Number.isFinite(dur) && dur > 0) {
    const pct = clamp((cur / dur) * 100, 0, 100);
    ctrlSeek.value = String(Math.round(pct * 10));
    timelineFill.style.width = `${pct.toFixed(2)}%`;
    timelineBoot.style.left = `${pct.toFixed(2)}%`;
    ctrlTime.textContent = `${fmtTime(cur)} / ${fmtTime(dur)}`;
  }
}

video.addEventListener('timeupdate', updateTimelineUi);
video.addEventListener('loadedmetadata', updateTimelineUi);

ctrlSeek.addEventListener('input', () => {
  if (Number.isFinite(video.duration) && video.duration > 0) {
    const pct = Number(ctrlSeek.value) / 1000;
    video.currentTime = pct * video.duration;
    updateTimelineUi();
  }
});

function syncMuteUi() {
  const muted = video.muted;
  ctrlMute.setAttribute('aria-pressed', String(muted));
  ctrlMuteIcon.textContent = muted ? '🔇' : '🔊';
}

ctrlMute.addEventListener('click', () => {
  video.muted = !video.muted;
  syncMuteUi();
});

ctrlFullscreen.addEventListener('click', () => {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else if (playerCard.requestFullscreen) {
    playerCard.requestFullscreen().catch(() => {});
  } else if (video.webkitEnterFullscreen) {
    // iOS Safari native fullscreen support!
    video.webkitEnterFullscreen();
  }
});

// Switch between Horizontal 16:9 (Approved Full Clip) and Reels 9:16!
document.querySelectorAll('.format-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    const fmt = tab.dataset.format;
    const cfg = VIDEO_SOURCES[fmt];
    if (!cfg) return;

    document.querySelectorAll('.format-tab').forEach((t) => {
      const active = t === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });

    const wasPlaying = !video.paused;
    videoStage.dataset.aspect = fmt;
    playerCard.classList.toggle('is-reels', fmt === '9x16');
    video.poster = cfg.poster;
    video.src = cfg.src;
    video.load();
    ctrlTime.textContent = `0:00 / ${cfg.fallbackDur}`;
    timelineFill.style.width = '0%';
    timelineBoot.style.left = '0%';

    const g = puddle.getPuddleGeometry();
    puddle.spawnSplash(g.cx, g.cy, 1.15, fmt === '9x16' ? 'REELS!' : 'CLIPE!');

    if (wasPlaying) {
      video.play().catch(() => {});
    }
  });
});

// Pause video automatically if scrolled completely out of view (Awwwards 17-video.md rule)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !video.paused) {
    video.pause();
  }
});
