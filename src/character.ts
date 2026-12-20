import './portrait.css';
import { mountLettering } from './lettering';

export type View = 'home' | 'about' | 'work' | 'contact';

type Clip = {
  name: string;
  video: HTMLVideoElement;
  to: View;
  loop: boolean;
  state?: 'waiting' | 'starting';
  cancelFrame?: () => void;
};

export const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

function drawing(view: View) {
  return new URL(`../docs/crayon/loops/${view}.webp`, import.meta.url).href;
}

// Match the 12-frame lead-in in draw/film.js to the amount of head tilt
// or envelope extension on screen. A queued turn begins from neutral.
function cue(view: View, time: number) {
  if (view !== 'home' && view !== 'contact') return 0;
  const [start, peak, release, end] = view === 'home'
    ? [1.04, 1.86, 3.36, 4.42] : [.62, 1.18, 1.6, 2.5];
  const weight = Math.max(0, Math.min(1, (time - start) / (peak - start), (end - time) / (end - release)));
  return Math.round((1 - weight) * 12) / 60;
}

export function animate(scene: HTMLElement) {
  const poster = scene.querySelector('img')!;
  const films = [...scene.querySelectorAll('video')];
  const surface = scene.querySelector('canvas')!;
  const ink = surface.getContext('2d', { alpha: false });
  const showSkills = mountLettering(scene);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let goal: View = 'home';
  let anchor: View = 'home';
  let live: Clip | undefined;
  let pending: Clip | undefined;
  let timeout: number | undefined;
  let onscreen = true;
  let awake = false;

  function cancelPending() {
    clearTimeout(timeout);
    pending?.cancelFrame?.();
    pending?.video.pause();
    pending = undefined;
  }

  function still() {
    cancelPending();
    live?.cancelFrame?.();
    live = undefined;
    for (const film of films) {
      film.pause();
      film.className = '';
    }
    anchor = goal;
    const image = drawing(goal);
    if (poster.src !== image) poster.src = image;
    scene.classList.remove('ready');
    showSkills(goal === 'work');
  }

  function prepare(name: string): Clip {
    const video = films.find(film => film !== live?.video)!;
    video.muted = true;
    video.loop = name === goal;
    const path = new URL(`../docs/crayon/loops/${name}.mp4`, import.meta.url).href;
    if (video.src !== path || video.error) video.src = path;
    return { name, video, to: goal, loop: video.loop };
  }

  // One persistent surface owns the visible frame. Never clear it on a seek,
  // a loop boundary, or a decoder swap. A late callback can't repaint an old pose.
  function present(clip: Clip, time = clip.video.currentTime) {
    const { video } = clip;
    if (!ink || !awake || video.paused || (clip !== live && clip !== pending)) return;
    clip.cancelFrame?.();
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !video.seeking) {
      ink.drawImage(video, 0, 0, surface.width, surface.height);
      if (clip === pending) {
        clearTimeout(timeout);
        if (live) {
          live.cancelFrame?.();
          live.video.pause();
          live.video.className = '';
        }
        live = clip;
        pending = undefined;
        anchor = clip.to;
        video.className = 'live';
        scene.classList.add('ready');
        showSkills(clip.loop && anchor === 'work');
        if (clip.name === 'home' && !saveData) prepare('home-work');
        advance();
      } else if (pending?.state === 'waiting' && pending.video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        // Gate the cut on the actual rendered pose, even if buffering took
        // longer than an entire wave. The hand is upright twice per cycle.
        const wave = time % .375;
        if (anchor !== 'about' || (time >= 2.5 && time <= 3.1) || wave <= .018 || wave >= .357) {
          start(pending, time);
          return;
        }
      }
    }
    if (video.ended) return;
    if (typeof video.requestVideoFrameCallback === 'function') {
      const id = video.requestVideoFrameCallback((_, frame) => present(clip, frame.mediaTime));
      clip.cancelFrame = () => video.cancelVideoFrameCallback(id);
    } else {
      const id = requestAnimationFrame(() => present(clip));
      clip.cancelFrame = () => cancelAnimationFrame(id);
    }
  }

  async function play(clip: Clip) {
    try {
      await clip.video.play();
      present(clip);
    } catch {
      if (awake && (pending === clip || live === clip)) still();
    }
  }

  function start(clip: Clip, time = 0) {
    clearTimeout(timeout);
    clip.state = 'starting';
    live?.cancelFrame?.();
    live?.video.pause();
    const offset = clip.loop ? 0 : cue(anchor, time);
    if (clip.video.currentTime !== offset) clip.video.currentTime = offset;
    timeout = window.setTimeout(still, 5000);
    void play(clip);
  }

  // Buffer the successor while a turn plays. Only the latest choice should
  // follow it, even if a second tap arrives before the first frame is ready.
  function advance() {
    if (!awake || reduced.matches || !ink) return;
    if (live?.loop && anchor === goal) {
      if (pending) cancelPending();
      return;
    }
    const name = anchor === goal ? goal : anchor + '-' + goal;
    if (pending?.name !== name) {
      cancelPending();
      pending = prepare(name);
    }
    if (pending.state || (live && !live.loop && !live.video.ended)) return;
    if (live?.loop && !live.video.paused && !pending.video.error) {
      const next = pending;
      next.state = 'waiting';
      // Some devices won't preload a paused film. Start it explicitly if
      // the decoder or frame callbacks haven't signalled readiness.
      timeout = window.setTimeout(() => start(next, live?.video.currentTime), 650);
    } else start(pending, live?.loop ? live.video.currentTime : 0);
  }

  function refresh() {
    awake = onscreen && !document.hidden && getComputedStyle(scene).visibility !== 'hidden';
    if (!ink || reduced.matches) {
      still();
      return;
    }
    if (!awake) {
      cancelPending();
      live?.cancelFrame?.();
      live?.video.pause();
      return;
    }
    advance();
    if (live?.video.paused && !live.video.ended && !pending?.state) void play(live);
  }

  for (const video of films) {
    video.addEventListener('ended', () => {
      if (video === live?.video) advance();
    });
    video.addEventListener('error', () => {
      if (video === live?.video && video.error) still();
    });
  }
  poster.addEventListener('error', () => {
    const fallback = new URL(`../docs/crayon/art/${anchor}.webp`, import.meta.url).href;
    if (poster.src !== fallback) poster.src = fallback;
  });
  reduced.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('resize', refresh);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      refresh();
    }).observe(scene);
  }
  refresh();

  return {
    anticipate(next: View) {
      if (!awake || !live?.loop || pending || next === anchor || saveData) return;
      prepare(anchor + '-' + next);
    },
    pose(next: View) {
      goal = next;
      refresh();
    }
  };
}
