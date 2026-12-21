import './portrait.css';
import { mountLettering } from './lettering';

const views = ['home', 'about', 'work', 'contact'] as const;
export type View = typeof views[number];

type Clip = {
  name: string;
  video: HTMLVideoElement;
  to: View;
  loop: boolean;
  state?: 'waiting' | 'starting';
  cancelFrame?: () => void;
};

const connection = (navigator as Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
}).connection;
export const saveData = connection?.saveData;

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

// The hand crosses upright every half-wave. A slower display may skip
// the exact crossing, so check the interval between rendered frames too.
function handUpright(time: number, previous = time) {
  const halfWave = .375;
  const phase = time % halfWave;
  return time < .06 || (time >= 2.5 && time <= 3.1) ||
    Math.min(phase, halfWave - phase) <= .025 || phase < previous % halfWave;
}

export function animate(scene: HTMLElement) {
  const poster = scene.querySelector('img')!;
  const films = [...scene.querySelectorAll('video')];
  // A tap has no hover lead time. Reuse one paused slot per possible turn.
  const warmAll = matchMedia('(hover: none)').matches && !saveData &&
    (!connection?.effectiveType || connection.effectiveType === '4g');
  while (warmAll && films.length < views.length) {
    const video = films[0].cloneNode() as HTMLVideoElement;
    scene.append(video);
    films.push(video);
  }
  const surface = scene.querySelector('canvas')!;
  const ink = surface.getContext('2d', { alpha: false });
  const showSkills = mountLettering(scene);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let goal: View = 'home';
  let anchor: View = 'home';
  let live: Clip | undefined;
  let frameTime = 0;
  let pending: Clip | undefined;
  let timeout: number | undefined;
  let onscreen = true;
  let awake = false;

  function cancelPending() {
    clearTimeout(timeout);
    if (live?.loop && live.video.playbackRate !== 1) live.video.playbackRate = 1;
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

  function primeTurns() {
    if (saveData || reduced.matches || goal !== anchor || pending || !awake) return;
    if (!warmAll) {
      if (anchor === 'home') prepare('home-work');
      return;
    }
    const spare = films.filter(film => film !== (live?.video ?? films[0]));
    for (const view of views) {
      if (view !== anchor) prepare(anchor + '-' + view, spare.shift());
    }
  }

  function prepare(name: string, slot?: HTMLVideoElement): Clip {
    const path = new URL(`../docs/crayon/loops/${name}.mp4`, import.meta.url).href;
    const free = films.filter(film => film !== live?.video);
    const video = slot ?? free.find(film => film.src === path) ?? free[0];
    video.muted = true;
    video.loop = name === goal;
    if (video.src !== path || video.error) video.src = path;
    // Seek during anticipation. Recheck on selection in case the pose changed.
    const offset = video.loop ? 0 : cue(anchor, live?.loop ? frameTime : 0);
    if (video.currentTime !== offset) video.currentTime = offset;
    return { name, video, to: goal, loop: video.loop };
  }

  // One persistent surface owns the visible frame. Never clear it on a seek,
  // a loop boundary, or a decoder swap. A late callback can't repaint an old pose.
  function present(clip: Clip, time = clip.video.currentTime) {
    const { video } = clip;
    if (!ink || !awake || video.paused || (clip !== live && clip !== pending)) return;
    clip.cancelFrame?.();
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !video.seeking) {
      const previous = frameTime;
      ink.drawImage(video, 0, 0, surface.width, surface.height);
      frameTime = time;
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
        if (clip.loop) primeTurns();
        advance();
      } else if (pending?.state === 'waiting' && handUpright(time, previous)) {
        start(pending);
        return;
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
      if (clip === pending && live?.loop && !live.video.paused) {
        // The old loop kept moving during a cold load. Match its last pose
        // if it drifted by more than two frames while the turn buffered.
        live.cancelFrame?.();
        live.video.pause();
        const offset = cue(anchor, frameTime);
        if (Math.abs(offset - clip.video.currentTime) > 2 / 60) clip.video.currentTime = offset;
      }
      present(clip);
    } catch {
      if (awake && (pending === clip || live === clip)) {
        still();
        primeTurns();
      }
    }
  }

  function start(clip: Clip) {
    clearTimeout(timeout);
    clip.state = 'starting';
    // Keep the last drawing moving over a slow connection, except when
    // holding the upright hand for the start of an About exit.
    if (anchor === 'about' || clip.video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      live?.cancelFrame?.();
      live?.video.pause();
    }
    clip.video.playbackRate = clip.loop ? 1 : 1.2;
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
    if (live?.loop && anchor === 'about' && !live.video.paused && !handUpright(frameTime)) {
      const next = pending;
      next.state = 'waiting';
      // Finish only the current half-wave. Bound the wait if callbacks stall.
      live.video.playbackRate = 1.5;
      timeout = window.setTimeout(() => start(next), 280);
    } else start(pending);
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
