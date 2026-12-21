import './portrait.css';
import { createFilmCache, mobileFilm } from './filmCache';
import { mountLettering } from './lettering';

export type View = 'home' | 'about' | 'work' | 'contact';

type Clip = {
  name: string;
  video: HTMLVideoElement;
  to: View;
  loop: boolean;
  state?: 'waiting' | 'starting';
  primed?: boolean;
  cancelFrame?: () => void;
};

export const saveData = (navigator as Navigator & {
  connection?: { saveData?: boolean };
}).connection?.saveData;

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

function hasFrame(video: HTMLVideoElement) {
  return video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !video.seeking;
}

export function animate(scene: HTMLElement) {
  const poster = scene.querySelector('img')!;
  const films = [...scene.querySelectorAll('video')];
  const surface = scene.querySelector('canvas')!;
  // Choose one resolution for the session so a rotation never clears the ink.
  const compact = matchMedia('(max-width: 500px)').matches || scene.clientWidth <= 250;
  const cache = compact && !saveData ? createFilmCache() : undefined;
  if (compact) {
    surface.width = 500;
    surface.height = 530;
  }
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
  let blocked = false;
  let useVideoFrames = typeof films[0].requestVideoFrameCallback === 'function';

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

  function canWarm() {
    return awake && !reduced.matches && !pending && goal === anchor &&
      (blocked || !!live?.loop);
  }

  function primeFilms() {
    if (saveData || !canWarm()) return;
    if (cache) void cache.warm(canWarm);
    if (!live || live.primed || (anchor !== 'home' && !(compact && anchor === 'about'))) return;
    const { buffered, duration } = live.video;
    if (!cache && (!buffered.length || buffered.end(0) < duration - .05)) return;
    const loop = live;
    const turn = anchor + '-work';
    loop.primed = true;
    const loading = cache?.load(turn);
    if (!loading) prepare(turn);
    else void loading.then(() => {
      if (live === loop && canWarm()) prepare(turn);
    });
  }

  function prepare(name: string, slot?: HTMLVideoElement): Clip {
    const path = compact
      ? cache?.source(name) ?? mobileFilm(name)
      : new URL(`../docs/crayon/loops/${name}.mp4`, import.meta.url).href;
    // Keep the current drawing alive and reuse a buffered clip if possible.
    const spare = films.filter(film => film !== live?.video);
    const video = slot ?? spare.find(film => film.src === path) ?? spare[0];
    video.dataset.clip = name;
    video.muted = true;
    video.loop = !name.includes('-');
    if (video.src !== path || video.error) video.src = path;
    // Seek during anticipation. Recheck on selection in case the pose changed.
    const offset = video.loop ? 0 : cue(anchor, live?.loop ? frameTime : 0);
    if (Math.abs(video.currentTime - offset) > 1 / 120) video.currentTime = offset;
    return { name, video, to: goal, loop: video.loop };
  }

  // One persistent surface owns the visible frame. Never clear it on a seek,
  // a loop boundary, or a decoder swap. A late callback can't repaint an old pose.
  function present(clip: Clip, time = clip.video.currentTime) {
    const { video } = clip;
    if (!ink || !awake || video.paused || (clip !== live && clip !== pending)) return;
    clip.cancelFrame?.();
    if (hasFrame(video)) {
      const previous = frameTime;
      if (clip === pending || useVideoFrames || Math.floor(previous * 60) !== Math.floor(time * 60)) {
        ink.drawImage(video, 0, 0, surface.width, surface.height);
      }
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
        primeFilms();
        advance();
      } else if (pending?.state === 'waiting' && hasFrame(pending.video) && handUpright(time, previous)) {
        start(pending);
        return;
      }
    }
    if (video.ended) return;
    if (useVideoFrames) {
      // WebKit can keep decoding an invisible video without delivering
      // frame callbacks. Fall back to the display clock if that happens.
      const id = video.requestVideoFrameCallback((_, frame) => present(clip, frame.mediaTime));
      const watchdog = window.setTimeout(() => {
        useVideoFrames = false;
        present(clip);
      }, 90);
      clip.cancelFrame = () => {
        clearTimeout(watchdog);
        video.cancelVideoFrameCallback(id);
      };
    } else {
      const id = requestAnimationFrame(() => present(clip));
      clip.cancelFrame = () => cancelAnimationFrame(id);
    }
  }

  async function play(clip: Clip) {
    try {
      await clip.video.play();
      if (!compact && clip === pending && live?.loop && !live.video.paused) {
        // The old loop kept moving during a cold load. Match its last pose
        // if it drifted by more than two frames while the turn buffered.
        live.cancelFrame?.();
        live.video.pause();
        const offset = cue(anchor, frameTime);
        if (Math.abs(offset - clip.video.currentTime) > 2 / 60) clip.video.currentTime = offset;
      }
      present(clip);
    } catch (error) {
      if (awake && (pending === clip || live === clip)) {
        blocked = error instanceof DOMException && error.name === 'NotAllowedError';
        still();
        if (blocked && cache) {
          // The home poster owns the screen. Both decoders are free.
          primeFilms();
          if (goal === 'home') {
            await Promise.all([cache.load('home-work'), cache.load('work')]);
            if (blocked && goal === 'home' && canWarm()) {
              prepare('home-work', films[0]);
              prepare('work', films[1]);
            }
          }
        } else if (!blocked && !clip.loop) {
          // A failed turn should not strand the destination on its poster.
          advance();
        }
      }
    }
  }

  function start(clip: Clip, retry = false) {
    clearTimeout(timeout);
    clip.state = 'starting';
    // On phones keep the current loop moving until present() actually
    // draws the next frame. Don't seek again after play() has started.
    if (!compact && hasFrame(clip.video)) {
      live?.cancelFrame?.();
      live?.video.pause();
    }
    clip.video.playbackRate = clip.loop || retry ? 1 : 1.2;
    if (!clip.loop) {
      const cached = clip.video.src.startsWith('blob:');
      timeout = window.setTimeout(() => {
        if (pending !== clip) return;
        if (cached && !retry) {
          // A cached turn needs no network wait. Reset a stuck decoder once
          // at normal speed without seeking. Ignore the old play() promise.
          clip.cancelFrame?.();
          pending = { ...clip, cancelFrame: undefined };
          clip.video.load();
          start(pending, true);
          return;
        }
        still();
        advance();
      }, cached ? (retry ? 500 : 350) : 5000);
    }
    void play(clip);
  }

  // Buffer the successor while a turn plays. Only the latest choice should
  // follow it, even if a second tap arrives before the first frame is ready.
  function advance() {
    if (!awake || blocked || reduced.matches || !ink) return;
    if (live?.loop && anchor === goal) {
      if (pending) cancelPending();
      return;
    }
    const name = anchor === goal ? goal : anchor + '-' + goal;
    if (pending?.name !== name) {
      cancelPending();
      // Let the current loop keep moving until both the turn and its
      // destination are available. A later tap supersedes this choice.
      if (cache) {
        const turn = cache.load(name);
        const loop = name === goal ? undefined : cache.load(goal);
        if (turn || loop) {
          const next = goal;
          return Promise.all([turn, loop]).then(() => {
            if (goal === next) advance();
          });
        }
      }
      pending = prepare(name);
    }
    if (pending.state || (live && !live.loop && !live.video.ended)) return;
    if (live?.loop && anchor === 'about' && !live.video.paused &&
        (!handUpright(frameTime) || !hasFrame(pending.video))) {
      const next = pending;
      next.state = 'waiting';
      // A mid-wave rate change can stall WebKit's mobile decoder. Let the
      // hand reach its next crossing at normal speed on compact screens.
      if (!compact) live.video.playbackRate = 1.5;
      timeout = window.setTimeout(() => start(next), compact ? 350 : 280);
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
    const loading = advance();
    primeFilms();
    if (live?.video.paused && !live.video.ended && !pending?.state) void play(live);
    return loading;
  }

  for (const video of films) {
    // A ready frame can arrive before play() settles. Don't wait for its
    // promise if the decoder is already playing the selected mobile clip.
    video.addEventListener('playing', () => {
      if (compact && pending?.video === video && pending.state === 'starting' && hasFrame(video)) {
        present(pending);
      }
    });
    video.addEventListener('progress', () => {
      if (video === live?.video) primeFilms();
    });
    video.addEventListener('ended', () => {
      if (video === live?.video) advance();
    });
    video.addEventListener('error', () => {
      if (video === live?.video && video.error) still();
    });
  }

  function retryBlockedPlayback(event: Event) {
    if (!blocked || !event.isTrusted) return;
    // A topic's click will select the right clip. Elsewhere on iOS a tap
    // may produce touchend without a click at all.
    if (event.type === 'touchend' && event.target instanceof Element && event.target.closest('button')) return;
    blocked = false;
    refresh();
  }
  document.addEventListener('touchend', retryBlockedPlayback, { passive: true });
  document.addEventListener('click', retryBlockedPlayback);
  document.addEventListener('keydown', retryBlockedPlayback);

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
      const name = anchor + '-' + next;
      if (!cache || !cache.load(name)) prepare(name);
    },
    pose(next: View, userGesture: boolean) {
      goal = next;
      // Start the requested clip inside the tap, before mounting the gallery.
      if (userGesture) blocked = false;
      return refresh();
    }
  };
}
