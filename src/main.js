/**
 * Turma da Galochinha — Main Interactive Coordinator
 * 1) Cold-start safe Hero Asset Preloader (decodes sprites & boots BEFORE starting entrance, zero FOUC, zero video contention)
 * 2) Custom "Botinha Escolhida" Mouse Pointer (1:1 tracking, click stomp + splash ring, instant swap between Rosa, Azul & Preta)
 * 3) Mouse hover & touch proximity reactions on all 5 characters
 * 4) Signature "Botinha que Pisa" custom scrollbar + stomp button
 * 5) Diegetic In-Puddle Autoplay Video directly inside the water surface (16:9 desktop pond / 9:16 mobile lagoon)
 */

import { createPuddleEngine } from './puddleEngine.js';
import { createSfxManager } from './sfxManager.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

// Ensure clean top park start on fresh load (prevent mid-scroll browser restoration glitches)
if ('scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual';
}
if (!window.location.hash) {
  window.scrollTo(0, 0);
}

const sfx = createSfxManager();
const canvas = document.getElementById('puddle-canvas');
const video = document.getElementById('main-video');
const puddle = createPuddleEngine(canvas, video);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointerMq = window.matchMedia('(hover: hover) and (pointer: fine)');

const journeySection = document.getElementById('puddle-journey');
const stickyViewport = document.getElementById('sticky-viewport');
const skyBackdrop = document.getElementById('sky-backdrop');
const heroCopy = document.getElementById('hero-copy');
const stompCta = document.getElementById('stomp-cta');

/* ================= BOOT CATALOG & CUSTOM CHOSEN-BOOT MOUSE POINTER ================= */
const BOOT_CATALOG = {
  rosa: './boots/galocha_rosa.webp',
  azul: './boots/galocha_azul.webp',
  preta: './boots/galocha_preta.webp',
};

const bootCursor = document.getElementById('boot-cursor');
const bootCursorImg = document.getElementById('boot-cursor-img');
const bootTrack = document.getElementById('boot-track');
const bootThumb = document.getElementById('boot-thumb');
const bootThumbImg = document.getElementById('boot-thumb-img');
const stompCtaBoot = document.getElementById('stomp-cta-boot');
const bootProgressFill = document.getElementById('boot-progress-fill');
const bootFootprints = document.getElementById('boot-footprints');

const cursorUrlCache = new Map();

function applyHardwareBootCursorFallback(bootSrc) {
  if (!finePointerMq.matches) return;
  if (cursorUrlCache.has(bootSrc)) {
    document.documentElement.style.setProperty('--boot-cursor-url', cursorUrlCache.get(bootSrc));
    document.documentElement.classList.add('boot-cursor-ready');
    return;
  }
  const im = new Image();
  im.src = bootSrc;
  im.onload = () => {
    try {
      const c = document.createElement('canvas');
      c.width = 44;
      c.height = 52;
      const cctx = c.getContext('2d');
      const ratio = Math.min(40 / (im.naturalWidth || 40), 48 / (im.naturalHeight || 48));
      const dw = (im.naturalWidth || 40) * ratio;
      const dh = (im.naturalHeight || 48) * ratio;
      cctx.drawImage(im, (44 - dw) * 0.5, 50 - dh, dw, dh);
      const cssVal = `url("${c.toDataURL('image/png')}") 16 44, pointer`;
      cursorUrlCache.set(bootSrc, cssVal);
      document.documentElement.style.setProperty('--boot-cursor-url', cssVal);
      document.documentElement.classList.add('boot-cursor-ready');
    } catch {
      // Ignore canvas security edge cases
    }
  };
}

let equippedBootColor = 'rosa';
try {
  const saved = window.localStorage.getItem('innpro_chosen_boot');
  if (saved && BOOT_CATALOG[saved]) equippedBootColor = saved;
} catch {
  // Ignore storage restrictions
}

function syncEquippedBootVisuals(colorName) {
  const safeColor = BOOT_CATALOG[colorName] ? colorName : 'rosa';
  const bootSrc = BOOT_CATALOG[safeColor];
  equippedBootColor = safeColor;

  bootThumbImg.src = bootSrc;
  stompCtaBoot.src = bootSrc;
  bootCursorImg.src = bootSrc;
  applyHardwareBootCursorFallback(bootSrc);

  document.querySelectorAll('.color-dot').forEach((d) => {
    d.classList.toggle('is-active', d.dataset.color === safeColor);
  });
  document.querySelectorAll('.boot-card').forEach((card) => {
    card.classList.toggle('is-selected', card.dataset.bootCard === safeColor);
  });

  try {
    window.localStorage.setItem('innpro_chosen_boot', safeColor);
  } catch {
    // Ignore storage restrictions
  }
}

syncEquippedBootVisuals(equippedBootColor);

// 1:1 Zero-Lag Chosen-Boot Mouse Pointer Tracking & Stomp on Click!
window.addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType === 'touch' || !finePointerMq.matches) {
      bootCursor.classList.remove('is-active');
      document.documentElement.classList.remove('boot-cursor-live');
      return;
    }

    document.documentElement.classList.add('boot-cursor-live');
    bootCursor.classList.add('is-active');
    bootCursor.style.transform = `translate3d(${e.clientX.toFixed(1)}px, ${e.clientY.toFixed(1)}px, 0) translate(-38%, -86%)`;

    const overControl = Boolean(e.target?.closest?.('button, a, [role="button"], .boot-card'));
    const overPlayingPuddle = scrollProgress >= 0.52 && puddle.isPointInPuddle(e.clientX, e.clientY);
    bootCursor.classList.toggle('is-interactive', overControl || overPlayingPuddle);
  },
  { passive: true }
);

window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType === 'touch' || !finePointerMq.matches) return;
    bootCursor.style.transform = `translate3d(${e.clientX.toFixed(1)}px, ${e.clientY.toFixed(1)}px, 0) translate(-38%, -86%)`;
    bootCursor.classList.remove('is-stomping');
    void bootCursor.offsetWidth;
    bootCursor.classList.add('is-stomping');
  },
  { passive: true }
);

document.addEventListener('mouseleave', () => {
  bootCursor.classList.remove('is-active');
  document.documentElement.classList.remove('boot-cursor-live');
});

/* ================= VIEWPORT-ADAPTIVE VIDEO SOURCE (DEFERRED UNTIL HERO SPRITES READY) ================= */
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
let videoSourceAttached = false;

function syncViewportVideoFormat(attachVideoNow = false) {
  const desiredKey = puddle.isPortraitViewport() ? '9x16' : '16x9';
  const cfg = VIDEO_SOURCES[desiredKey];

  if (desiredKey !== activeFormatKey) {
    activeFormatKey = desiredKey;
    puddle.setPoster(cfg.poster);
    video.poster = cfg.poster;
    if (videoSourceAttached) {
      const wasPlaying = !video.paused;
      video.src = cfg.src;
      video.load();
      if (wasPlaying) video.play().catch(() => {});
    }
  }

  if (attachVideoNow && !videoSourceAttached) {
    videoSourceAttached = true;
    video.preload = 'metadata';
    video.src = cfg.src;
    video.load();
    // Upgrade to full frame buffering shortly after metadata so cold hero stays 100% stutter-free
    window.setTimeout(() => {
      if (video.preload !== 'auto') {
        video.preload = 'auto';
      }
    }, 380);
  }
}

syncViewportVideoFormat(false);

/* ================= DIEGETIC AUTOPLAY & AUDIO UNLOCK ENGINE ================= */
const masterSoundBtn = document.getElementById('master-sound-btn');
const masterSoundIcon = document.getElementById('master-sound-icon');
const masterSoundLabel = document.getElementById('master-sound-label');
const jumpVideoBtn = document.getElementById('jump-to-video');

const shoreHud = document.getElementById('puddle-shore-hud');
const shoreSoundBtn = document.getElementById('puddle-video-a11y');

let scrollProgress = 0;
let pageScrollProgress = 0;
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
  if (!videoSourceAttached) {
    syncViewportVideoFormat(true);
  }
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
  if (!videoSourceAttached) {
    syncViewportVideoFormat(true);
  }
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
  if (!videoSourceAttached) syncViewportVideoFormat(true);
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

function updateScrollMetrics() {
  const scrollY = window.scrollY || window.pageYOffset || 0;
  const journeyMax = getJourneyMaxScroll();
  scrollProgress = clamp((scrollY - journeySection.offsetTop) / journeyMax, 0, 1);

  const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  pageScrollProgress = clamp(scrollY / docMax, 0, 1);

  puddle.setScrollProgress(scrollProgress);
  updateBootScrollbarVisual(pageScrollProgress);

  if (scrollProgress > 0.12 && !videoSourceAttached) {
    syncViewportVideoFormat(true);
  }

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
    syncViewportVideoFormat(videoSourceAttached);
    updateScrollMetrics();
  },
  { passive: true }
);

/* ================= 5 CHARACTERS: COLD-LOAD SAFE PRELOAD, ENTRANCE & REACTIONS ================= */
const CHAR_CONFIG = [
  {
    id: 'unicornio',
    idleSrc: './sprites/unicornio_idle.webp',
    jumpSrc: './sprites/unicornio_jump.webp',
    slotX: -0.34,
    slotY: -0.02,
    exitDir: -1.35,
    enterDelay: 0.10,
    enterFromX: -220,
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
    enterDelay: 0.22,
    enterFromX: -150,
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
    enterDelay: 0.32,
    enterFromX: 150,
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
    enterDelay: 0.42,
    enterFromX: 220,
    phase: 5.0,
    z: 18,
  },
];

const actors = CHAR_CONFIG.map((cfg) => {
  const el = document.querySelector(`.char-actor[data-char="${cfg.id}"]`);
  const img = el.querySelector('img');
  el.style.zIndex = String(cfg.z);
  return {
    ...cfg,
    el,
    img,
    landed: false,
    jumpOffset: 0,
    jumpVel: 0,
    tilt: 0,
    targetTilt: 0,
    excitedUntil: 0,
    lastReactTs: 0,
    screenX: -999,
    screenY: -999,
  };
});

// Preload & GPU-decode all 10 hero character sprites + 3 boot images BEFORE starting entrance!
let heroEntranceReady = false;
let entranceStartSec = 0;

function preloadAndDecodeImage(url) {
  return new Promise((resolve) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      if (typeof im.decode === 'function') {
        im.decode().then(resolve).catch(resolve);
      } else {
        resolve();
      }
    };
    im.onerror = () => resolve();
    im.src = url;
  });
}

(function prepareHeroSceneFirst() {
  const heroUrls = [
    './brand/titulo_turma_galochinha_oficial.webp',
    ...Object.values(BOOT_CATALOG),
    ...CHAR_CONFIG.flatMap((c) => [c.idleSrc, c.jumpSrc]),
  ];

  const allDecoded = Promise.all(heroUrls.map(preloadAndDecodeImage));
  const safetyTimeout = new Promise((resolve) => window.setTimeout(resolve, 650));

  Promise.race([allDecoded, safetyTimeout]).then(() => {
    // Wait one animation frame after decode so layout metrics (innerWidth/innerHeight/canvas) are 100% settled!
    requestAnimationFrame((ts) => {
      updateScrollMetrics();
      entranceStartSec = ts * 0.001;
      heroEntranceReady = true;
      if (reducedMotion) {
        for (const a of actors) a.landed = true;
      }
      // Now that the opening scene is 100% decoded & running at 60fps, start background video preload!
      syncViewportVideoFormat(true);
    });
  });
})();

function exciteCharacter(actor, pointerX = null, shout = 'CHAP!') {
  if (!heroEntranceReady || !actor.landed) return;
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

    if (!heroEntranceReady || scrollProgress > 0.36) return;

    for (const actor of actors) {
      if (!actor.landed) continue;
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

/* ================= SIGNATURE MOVE: BOTINHA SCROLLBAR & BOOT EQUIP ================= */
function triggerBootStompVisual() {
  bootThumb.classList.remove('is-stomping');
  stompCta.classList.remove('is-stomping');
  bootCursor.classList.remove('is-stomping');
  void bootThumb.offsetWidth;
  bootThumb.classList.add('is-stomping');
  stompCta.classList.add('is-stomping');
  bootCursor.classList.add('is-stomping');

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

function setEquippedBoot(colorName) {
  syncEquippedBootVisuals(colorName);
  triggerBootStompVisual();
}

document.querySelectorAll('.color-dot').forEach((dot) => {
  dot.addEventListener('click', () => {
    setEquippedBoot(dot.dataset.color);
  });
});

document.querySelectorAll('.boot-card').forEach((card) => {
  card.addEventListener('click', () => {
    card.classList.remove('is-stomping');
    void card.offsetWidth;
    card.classList.add('is-stomping');
    setEquippedBoot(card.dataset.bootCard);
  });
});

/* ================= MAIN 60FPS ANIMATION LOOP ================= */
function tick(nowMs) {
  const nowSec = nowMs * 0.001;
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

  if (!video.paused && !video.muted) {
    video.volume = clamp(smoothstep(0.40, 0.72, scrollProgress), 0.08, 1.0);
  }

  // 5) Update all 5 characters ONLY after hero sprites are decoded (zero cold-start FOUC or 0x0 jump!)
  if (heroEntranceReady) {
    const elapsed = Math.max(0, nowSec - entranceStartSec);
    const g = puddle.getPuddleGeometry();
    const spreadW = isMobile ? (vw - 48) * 0.84 : Math.min(vw * 0.80, 1060);
    const centerShiftX = isMobile ? -14 : 0;
    const departT = smoothstep(0.05, 0.44, scrollProgress);

    for (const actor of actors) {
      const entElapsed = elapsed - actor.enterDelay;
      if (entElapsed < 0 && !reducedMotion) {
        actor.el.style.opacity = '0';
        actor.el.style.pointerEvents = 'none';
        continue;
      }

      const entP = reducedMotion ? 1 : clamp(entElapsed / 0.64, 0, 1);
      const easeEnt = 1 - Math.pow(1 - entP, 3);
      const enterArcY = reducedMotion ? 0 : -Math.sin(entP * Math.PI) * 118;
      const enterOffX = (1 - easeEnt) * actor.enterFromX;

      if (!actor.landed && entP >= 0.98) {
        actor.landed = true;
        puddle.spawnSplash(
          vw * 0.5 + centerShiftX + actor.slotX * spreadW,
          g.cy + actor.slotY * vh,
          1.1,
          actor.id === 'astronauta' ? 'CHAP!' : ''
        );
      }

      if (!reducedMotion && actor.landed) {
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

      const idleBob =
        reducedMotion || !actor.landed
          ? 0
          : Math.abs(Math.sin(nowSec * 4.6 + actor.phase)) * -10 * (1 - departT);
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

      const entScale = lerp(0.88, 1.0, easeEnt);
      const charScale = lerp(1, 0.68, departT) * entScale;
      const charOp = smoothstep(0.0, 0.24, entP) * (1 - smoothstep(0.28, 0.44, scrollProgress));
      const exitTilt = actor.exitDir * departT * 16;

      actor.el.style.opacity = charOp.toFixed(3);
      actor.el.style.pointerEvents = charOp < 0.25 || !actor.landed ? 'none' : 'auto';
      actor.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -90%) rotate(${(actor.tilt + exitTilt).toFixed(1)}deg) scale(${charScale.toFixed(3)})`;
    }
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
