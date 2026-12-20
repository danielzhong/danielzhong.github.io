import './portrait.css';
import { mountLettering } from './lettering';

export type View = 'home' | 'about' | 'work' | 'contact';

type Clip = {
  name: string;
  video: HTMLVideoElement;
  to: View;
  loop: boolean;
  starting?: boolean;
};

export const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

// Resolve the drawings and films against this module so Vite packages the
// same files for the production root and the nested development preview.
function drawing(view: View) {
  return new URL(`../docs/crayon/loops/${view}.webp`, import.meta.url).href;
}

export function animate(scene: HTMLElement) {
  const poster = scene.querySelector('img')!;
  const films = [...scene.querySelectorAll('video')];
  const showSkills = mountLettering(scene);
  if (import.meta.env.DEV && scene.classList.contains('pen-study')) {
    return { pose: (view: View) => showSkills(view === 'work'), anticipate() {} };
  }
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
    pending?.video.pause();
    pending = undefined;
  }

  function still() {
    cancelPending();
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
    video.className = '';
    video.muted = true;
    video.loop = name === goal;
    const path = new URL(`../docs/crayon/loops/${name}.mp4`, import.meta.url).href;
    if (video.src !== path || video.error) video.src = path;
    else if (video.currentTime) video.currentTime = 0;
    return { name, video, to: goal, loop: video.loop };
  }

  // Keep the outgoing frame painted until the other decoder is playing.
  // A transition ends on the first drawing of its destination loop.
  async function play(clip: Clip) {
    try {
      await clip.video.play();
    } catch {
      if (pending === clip) still();
      return;
    }
    if (pending !== clip) return;
    clearTimeout(timeout);
    // Release the actual last displayed gesture over the start of the
    // transition. Never speed up a wave or wait for its neutral frame.
    const soften = live?.loop;
    if (live) {
      live.video.pause();
      live.video.className = soften ? 'outgoing' : '';
    }
    live = clip;
    pending = undefined;
    anchor = clip.to;
    clip.video.className = 'live';
    scene.classList.add('ready');
    showSkills(clip.loop && anchor === 'work');
    // The first project spread has the most layout and decoding work.
    // Prime its entrance in the spare slot before a tap needs it.
    if (clip.name === 'home' && !saveData) prepare('home-work');
    if (soften) setTimeout(advance, 95);
    else advance();
  }

  // While a shot plays, buffer its successor in the other slot. A new
  // selection only replaces that queued shot, never a half-finished turn.
  function advance() {
    if (!awake || reduced.matches) return;
    if (live?.loop && anchor === goal) {
      if (pending) cancelPending();
      return;
    }
    const name = anchor === goal ? goal : anchor + '-' + goal;
    if (pending?.name !== name) {
      cancelPending();
      pending = prepare(name);
    }
    if (pending.starting || (live && !live.loop && !live.video.ended)) return;
    pending.starting = true;
    timeout = setTimeout(still, 5000);
    play(pending);
  }

  function refresh() {
    awake = onscreen && !document.hidden && getComputedStyle(scene).visibility !== 'hidden';
    if (reduced.matches) {
      still();
      return;
    }
    if (!awake) {
      cancelPending();
      live?.video.pause();
      return;
    }
    advance();
    if (live?.video.paused && !live.video.ended && !pending?.starting) {
      const clip = live;
      clip.video.play().catch(() => {
        if (live === clip && awake) still();
      });
    }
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
