/**
 * Opt-in interactive micro-SFX manager (Mixkit licensed real recordings).
 * Strictly silent until user opts in via header toggle (Awwwards 17-video.md rule #2).
 */

const FILES = {
  stomp: './sfx/stomp_splash.mp3',
  splash: './sfx/cartoon_splash.mp3',
  dino: './sfx/dino_roar.mp3',
  macaco: './sfx/macaco_laugh.mp3',
  astronauta: './sfx/astro_whoosh.mp3',
  unicornio: './sfx/uni_magic.mp3',
  vaquinha: './sfx/vaca_bell.mp3',
};

export function createSfxManager() {
  let enabled = false;
  try {
    enabled = localStorage.getItem('galochinha_sfx') === '1';
  } catch {
    enabled = false;
  }

  const cache = new Map();
  const lastPlayed = new Map();

  function preload() {
    for (const [key, url] of Object.entries(FILES)) {
      if (!cache.has(key)) {
        const a = new Audio(url);
        a.preload = 'auto';
        a.volume = key === 'stomp' ? 0.55 : 0.42;
        cache.set(key, a);
      }
    }
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    try {
      localStorage.setItem('galochinha_sfx', enabled ? '1' : '0');
    } catch {
      // ignore private mode storage restriction
    }
    if (enabled) preload();
    return enabled;
  }

  function play(key, minGapMs = 280) {
    if (!enabled) return;
    const now = performance.now();
    if (now - (lastPlayed.get(key) || 0) < minGapMs) return;
    lastPlayed.set(key, now);

    if (!cache.has(key)) preload();
    const base = cache.get(key);
    if (!base) return;
    try {
      const clone = base.cloneNode();
      clone.volume = base.volume;
      clone.play().catch(() => {});
    } catch {
      // ignore autoplay restriction
    }
  }

  return {
    isEnabled: () => enabled,
    setEnabled,
    play,
  };
}
