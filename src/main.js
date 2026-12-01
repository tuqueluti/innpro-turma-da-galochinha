/**
 * Turma da Galochinha — Main Interactive Coordinator (Diegetic In-Puddle Autoplay Edition)
 * 1) Staggered puddle-jump entrance of all 5 official characters
 * 2) Mouse hover & touch proximity reactions (pose swap, spring jump, tilt, puddle splash)
 * 3) Signature "Botinha que Pisa" custom scrollbar + stomp button (click to stomp & scroll, drag 1:1)
 * 4) Scroll-driven camera transition: characters hop outward -> top-down puddle centers on screen ->
 *    Omni 1.2 + Karaoke video plays AUTOMATICALLY directly inside the puddle water (zero external player!)
 * 5) Viewport-native framing: 16:9 widescreen pond on desktop/landscape, 9:16 lagoon on mobile portrait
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
const video = document.getElementById('main-video');
const puddle = createPuddleEngine(canvas, video);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const journeySection = document.getElementById('puddle-journey');
const stickyViewport = document.getElementById('sticky-viewport');
const skyBackdrop = document.getElementById('sky-backdrop');
const heroCopy = document.getElementById('hero-copy');
const stompCta = document.getElementById('stomp-cta');

/* ================= VIEWPORT-ADAPTIVE VIDEO SOURCE (16:9 POND / 9:16 LAGOON) ================= */
const VIDEO_SOURCES = {
  '16x9': {
    src: './video/turma-galochinha-omni-karaoke.mp4',
    poster: './video/poster-omni-16x9.webp',
  },
  '9x16': {
    src: './video/turma-galochinha-reels-9x16.mp4',
    poster: './video/poster-reels-9x16.webp',
  },
};

let activeFormatKey = null;

function syncViewportVideoFormat() {
  const desiredKey = puddle.isPortraitViewport() ? '9x16' : '16x9';
  if (desiredKey === activeFormatKey) return;
  activeFormatKey = desiredKey;

  const cfg = VIDEO_SOURCES[desiredKey];
  puddle.setPoster(cfg.poster);
  video.poster = cfg.poster;

  const currentAttr = video.getAttribute('src') || video.querySelector('source')?.getAttribute('src') || '';
  if (!currentAttr.endsWith(cfg.src.replace('./', ''))) {
    const wasPlaying = !video.paused;
    video.src = cfg.src;
    video.load();
    if (wasPlaying) {
      video.play().catch(() => {});
    }
  }
}

syncViewportVideoFormat();

/* ================= DIEGETIC AUTOPLAY & AUDIO UNLOCK ENGINE ================= */
const masterSoundBtn = document.getElementById('master-sound-btn');
const masterSoundIcon = document.getElementById('master-sound-icon');
const masterSoundLabel = document.getElementById('master-sound-label');
const jumpVideoBtn = document.getElementById('jump-to-video');

const shoreHud = document.getElementById('puddle-shore-hud');
const shoreSoundBtn = document.getElementById('puddle-video-a11y');

let scrollProgress = 0; // 0..1 inside #puddle-journey
let pageScrollProgress = 0; // 0..1 across entire document
let userUnlockedAudio = false;
let userManuallyMuted = false;
let userManuallyPaused = false;
let autoplayInFlight = false;

function isPuddleVisibleForPlayback() {
  const rect = stickyViewport.getBoundingClientRect();
  return scrollProgress >= 0.45 && rect.bottom > window.innerHeight * 0.34;
}

function syncSoundAndHudUi() {
  const soundActive = !video.muted && !userManuallyMuted;
  const sfxActive = sfx.isEnabled() || soundActive;

  masterSoundBtn.setAttribute('aria-pressed', String(sfxActive));
  masterSoundIcon.textContent = sfxActive ? '🔊' : '🔇';
  masterSoundLabel.textContent = sfxActive ? 'Som Ligado' : 'Ativar Som';
}

function ensureInWaterAutoplay(fromUserGesture = false) {
  if (userManuallyPaused && !fromUserGesture) return;

  const canPlayWithSound = userUnlockedAudio && !userManuallyMuted;
  video.muted = !canPlayWithSound;

  if (!video.paused) {
    syncSoundAndHudUi();
    return;
  }

  if (autoplayInFlight && !fromUserGesture) return;
  autoplayInFlight = true;

  const playPromise = video.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise
      .then(() => {
        autoplayInFlight = false;
        syncSoundAndHudUi();
      })
      .catch(() => {
        // Browser policy fallback when scrolling via wheel with zero prior clicks:
        // start playing muted immediately so the video NEVER freezes or asks for a play button!
        video.muted = true;
        video
          .play()
          .then(() => {
            autoplayInFlight = false;
            syncSoundAndHudUi();
          })
          .catch(() => {
            autoplayInFlight = false;
            syncSoundAndHudUi();
          });
      });
  } else {
    autoplayInFlight = false;
    syncSoundAndHudUi();
  }
}

function unlockAudioOnFirstGesture(divingIntoPuddle = false) {
  if (!userUnlockedAudio) {
    userUnlockedAudio = true;
    if (!userManuallyMuted) {
      sfx.setEnabled(true);
    }
  }

  if (divingIntoPuddle || isPuddleVisibleForPlayback()) {
    userManuallyPaused = false;
    ensureInWaterAutoplay(true);
  } else if (video.paused) {
    // Prime <video> element inside user gesture for iOS Safari / mobile Chrome scroll-autoplay blessing
    const prevMuted = video.muted;
    video.muted = true;
    const p = video.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (!isPuddleVisibleForPlayback()) {
          video.pause();
        }
        video.muted = userManuallyMuted;
        syncSoundAndHudUi();
      }).catch(() => {
        video.muted = prevMuted;
      });
    }
  }
  syncSoundAndHudUi();
}

// Unlock audio cleanly on first tap/click anywhere (except dedicated mute toggles which handle themselves)
window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.target.closest('#master-sound-btn') || e.target.closest('#puddle-video-a11y')) {
      return;
    }
    const isDiveAction = Boolean(
      e.target.closest('#stomp-cta') ||
        e.target.closest('#jump-to-video') ||
        e.target.closest('#boot-thumb') ||
        e.target.closest('#boot-track')
    );
    unlockAudioOnFirstGesture(isDiveAction);
  },
  { passive: true }
);

function toggleMasterSound() {
  userUnlockedAudio = true;
  if (video.muted || userManuallyMuted) {
    userManuallyMuted = false;
    video.muted = false;
    sfx.setEnabled(true);
    sfx.play('splash', 0);
    if (isPuddleVisibleForPlayback() && video.paused) {
      userManuallyPaused = false;
      ensureInWaterAutoplay(true);
    }
  } else {
    userManuallyMuted = true;
    video.muted = true;
    sfx.setEnabled(false);
  }
  syncSoundAndHudUi();
}

masterSoundBtn.addEventListener('click', toggleMasterSound);
shoreSoundBtn.addEventListener('click', toggleMasterSound);

video.addEventListener('play', syncSoundAndHudUi);
video.addEventListener('pause', syncSoundAndHudUi);
video.addEventListener('volumechange', syncSoundAndHudUi);
syncSoundAndHudUi();

/* ================= SCROLL METRICS & JUMP HELPERS ================= */
function getJourneyMaxScroll() {
  return Math.max(1, journeySection.offsetHeight - window.innerHeight);
}

function scrollToJourneyProgress(targetP, behavior = 'smooth') {
  const top = journeySection.offsetTop + clamp(targetP, 0, 1) * getJourneyMaxScroll();
  window.scrollTo({ top, behavior: reducedMotion ? 'auto' : behavior });
}

jumpVideoBtn.addEventListener('click', () => {
  unlockAudioOnFirstGesture(true);
  triggerBootStompVisual();
  scrollToJourneyProgress(0.88, 'smooth');
});

function updateScrollMetrics() {
  const scrollY = window.scrollY || window.pageYOffset || 0;
  const journeyMax = getJourneyMaxScroll();
  scrollProgress = clamp((scrollY - journeySection.offsetTop) / journeyMax, 0, 1);

  const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  pageScrollProgress = clamp(scrollY / docMax, 0, 1);

  puddle.setScrollProgress(scrollProgress);
  updateBootScrollbarVisual(pageScrollProgress);

  // Automatic In-Water Playback as soon as the puddle centers & video appears!
  if (isPuddleVisibleForPlayback()) {
    ensureInWaterAutoplay(false);
  } else if (scrollProgress < 0.34 || stickyViewport.getBoundingClientRect().bottom <= window.innerHeight * 0.22) {
    userManuallyPaused = false;
    if (!video.paused) {
      video.pause();
    }
  }
}

window.addEventListener('scroll', updateScrollMetrics, { passive: true });
window.addEventListener(
  'resize',
  () => {
    syncViewportVideoFormat();
    updateScrollMetrics();
  },
  { passive: true }
);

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
    exitDir: 0.0,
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

for (const actor of actors) {
  actor.el.addEventListener('pointerenter', (e) => {
    if (scrollProgress < 0.38) exciteCharacter(actor, e.clientX, 'CHAP!');
  });
  actor.el.addEventListener('pointerdown', (e) => {
    if (scrollProgress < 0.42) exciteCharacter(actor, e.clientX, 'CHAP!');
  });
}

/* ================= INTERACTIVE WATER SURFACE RIPPLES & TAP ON PUDDLE ================= */
let lastRippleMoveTs = 0;

stickyViewport.addEventListener(
  'pointermove',
  (e) => {
    const now = performance.now();
    const px = e.clientX;
    const py = e.clientY;

    if (now - lastRippleMoveTs > 60 && puddle.isPointInPuddle(px, py)) {
      puddle.spawnRipple(px, py, 68, 'rgba(224, 248, 255, 0.62)', 2.2);
      lastRippleMoveTs = now;
    }

    if (scrollProgress > 0.36) return;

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
  },
  { passive: true }
);

// Direct tap/click on the overhead water puddle ripples the water AND unmutes / toggles pause!
canvas.addEventListener('click', (e) => {
  if (!puddle.isPointInPuddle(e.clientX, e.clientY)) return;
  puddle.spawnSplash(e.clientX, e.clientY, 0.95, '');

  if (scrollProgress < 0.50) return;

  userUnlockedAudio = true;
  if (video.muted || userManuallyMuted) {
    userManuallyMuted = false;
    video.muted = false;
    sfx.setEnabled(true);
    if (video.paused) {
      userManuallyPaused = false;
      ensureInWaterAutoplay(true);
    }
  } else if (video.paused) {
    userManuallyPaused = false;
    ensureInWaterAutoplay(true);
  } else {
    userManuallyPaused = true;
    video.pause();
  }
  syncSoundAndHudUi();
});

/* ================= SIGNATURE MOVE: BOTINHA SCROLLBAR & STOMP ================= */
const bootTrack = document.getElementById('boot-track');
const bootThumb = document.getElementById('boot-thumb');
const bootThumbImg = document.getElementById('boot-thumb-img');
const stompCtaBoot = document.getElementById('stomp-cta-boot');
const bootProgressFill = document.getElementById('boot-progress-fill');
const bootFootprints = document.getElementById('boot-footprints');

let lastFootprintPct = -10;

function updateBootScrollbarVisual(docP) {
  const pct = clamp(docP * 100, 0, 100);
  bootProgressFill.style.height = `${pct.toFixed(1)}%`;
  const thumbTopPct = lerp(4, 92, docP);
  const wobbleDeg = reducedMotion ? 0 : Math.sin(docP * Math.PI * 18) * 10;
  bootThumb.style.top = `${thumbTopPct.toFixed(2)}%`;
  bootThumb.style.setProperty('--boot-wobble', `${wobbleDeg.toFixed(1)}deg`);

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
  void bootThumb.offsetWidth;
  bootThumb.classList.add('is-stomping');
  stompCta.classList.add('is-stomping');

  const g = puddle.getPuddleGeometry();
  puddle.spawnSplash(g.cx, g.cy, 1.45, 'CHAP!');
  sfx.play('stomp', 120);
}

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
    unlockAudioOnFirstGesture(true);
    triggerBootStompVisual();
    if (scrollProgress < 0.45) {
      scrollToJourneyProgress(0.84, 'smooth');
    } else if (pageScrollProgress < 0.88) {
      const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: docMax, behavior: reducedMotion ? 'auto' : 'smooth' });
    } else {
      scrollToJourneyProgress(0.0, 'smooth');
    }
  }
}

bootThumb.addEventListener('pointerup', finishBootPointer);
bootThumb.addEventListener('pointercancel', finishBootPointer);

bootTrack.addEventListener('click', (e) => {
  if (e.target === bootThumb || bootThumb.contains(e.target)) return;
  unlockAudioOnFirstGesture(true);
  const rect = bootTrack.getBoundingClientRect();
  const ratio = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
  const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  triggerBootStompVisual();
  window.scrollTo({ top: ratio * docMax, behavior: reducedMotion ? 'auto' : 'smooth' });
});

stompCta.addEventListener('click', () => {
  unlockAudioOnFirstGesture(true);
  triggerBootStompVisual();
  scrollToJourneyProgress(0.86, 'smooth');
});

function setEquippedBoot(bootSrc, colorName) {
  bootThumbImg.src = bootSrc;
  stompCtaBoot.src = bootSrc;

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

  // 1) Sky & Horizon tilts upward out of frame as camera pitches to 90° top-down view!
  const skyOutT = smoothstep(0.04, 0.48, scrollProgress);
  skyBackdrop.style.transform = `translate3d(0, ${(-skyOutT * 108).toFixed(2)}%, 0) scale(${(1 + skyOutT * 0.08).toFixed(3)})`;
  skyBackdrop.style.opacity = (1 - smoothstep(0.30, 0.48, scrollProgress)).toFixed(3);

  // 2) Hero Title & Subtitle lift cleanly upward
  const copyOutT = smoothstep(0.02, 0.28, scrollProgress);
  heroCopy.style.transform = `translate3d(-50%, ${(-copyOutT * 90).toFixed(1)}px, 0) scale(${(1 - copyOutT * 0.12).toFixed(3)})`;
  heroCopy.style.opacity = (1 - copyOutT).toFixed(3);

  // 3) Floating Stomp CTA fades away as overhead puddle video takes over
  const ctaOut = smoothstep(0.38, 0.56, scrollProgress);
  stompCta.style.opacity = (1 - ctaOut).toFixed(3);
  stompCta.style.pointerEvents = ctaOut > 0.75 ? 'none' : 'auto';

  // 4) Show unmute water-drop hint ONLY if browser forced muted on wheel-only scroll; zero HUD once sound is on!
  const showUnmuteHint =
    video.muted &&
    !userManuallyMuted &&
    scrollProgress >= 0.56 &&
    stickyViewport.getBoundingClientRect().bottom > vh * 0.45;
  shoreHud.classList.toggle('is-visible', showUnmuteHint);

  // Smooth diegetic water volume swell based on camera proximity to the puddle
  if (!video.paused && !video.muted) {
    video.volume = clamp(smoothstep(0.40, 0.72, scrollProgress), 0.08, 1.0);
  }

  // 5) Interactive cursor cue when hovering over the playing water puddle
  canvas.style.cursor = scrollProgress >= 0.52 ? 'pointer' : 'default';

  // 6) Update all 5 characters: Opening Puddle-Jump Entrance + Idle Bounce + Pointer Physics + Scroll Departure!
  const g = puddle.getPuddleGeometry();
  const spreadW = isMobile ? (vw - 48) * 0.84 : Math.min(vw * 0.80, 1060);
  const centerShiftX = isMobile ? -14 : 0;
  const departT = smoothstep(0.05, 0.44, scrollProgress);

  for (const actor of actors) {
    const entElapsed = elapsed - actor.enterDelay;
    const entP = reducedMotion ? 1 : clamp(entElapsed / 0.72, 0, 1);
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

    if (!reducedMotion) {
      actor.jumpOffset += actor.jumpVel;
      actor.jumpVel += 0.92;
      if (actor.jumpOffset > 0) {
        if (actor.jumpVel > 4.5) {
          puddle.spawnRipple(actor.screenX, actor.screenY, 78, 'rgba(255, 255, 255, 0.72)', 2.4);
        }
        actor.jumpOffset = 0;
        actor.jumpVel = 0;
      }
      actor.tilt = lerp(actor.tilt, actor.targetTilt, 0.18);
    }

    if (nowMs > actor.excitedUntil && actor.el.classList.contains('is-excited')) {
      actor.el.classList.remove('is-excited');
      actor.img.src = actor.idleSrc;
      actor.targetTilt = 0;
    }

    const idleBob = reducedMotion ? 0 : Math.abs(Math.sin(nowSec * 4.6 + actor.phase)) * -10 * (1 - departT);
    const hopOutArc = reducedMotion ? 0 : Math.abs(Math.sin(departT * Math.PI * 3.5)) * -34 * departT;
    let exitX = actor.exitDir * (vw * 0.62) * departT;
    let exitY = -departT * vh * 0.14 + hopOutArc;
    if (actor.id === 'astronauta') {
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

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !video.paused) {
    video.pause();
  } else if (!document.hidden && isPuddleVisibleForPlayback() && !userManuallyPaused) {
    ensureInWaterAutoplay(false);
  }
});
