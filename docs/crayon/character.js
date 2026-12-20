import './player.css';

import { mountLettering } from '../../src/lettering';

export function animate(scene) {
  const poster = scene.querySelector('img');
  const films = [...scene.querySelectorAll('video')];
  const showSkills = mountLettering(scene);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let goal = 'home';
  let anchor = 'home';
  let live, pending;
  let timeout;
  let onscreen = true;
  let awake = false;

  // Each view has one ink drawing. Skip the crayon movies for this study.
  const art = new URLSearchParams(location.search).get('art');
  if (art === 'pen' || art === 'pen-dark') {
    scene.classList.add('pen-study');
    scene.dataset.art = art;
    return {
      pose(view) { showSkills(view === 'work'); },
      anticipate() {},
    };
  }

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
    const image = './loops/' + goal + '.webp';
    if (poster.getAttribute('src') !== image) poster.src = image;
    scene.classList.remove('ready');
    showSkills(goal === 'work');
  }

  function prepare(name) {
    const video = films.find(film => film !== live?.video);
    video.className = '';
    video.muted = true;
    video.loop = name === goal;
    const path = './loops/' + name + '.mp4';
    if (video.getAttribute('src') !== path || video.error) video.src = path;
    else if (video.currentTime) video.currentTime = 0;
    return { name, video, to: goal, loop: video.loop };
  }

  // Keep the outgoing frame painted until the other decoder is playing.
  // A transition ends on the first drawing of its destination loop.
  async function play(clip) {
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
    if (clip.name === 'home' && !navigator.connection?.saveData) prepare('home-work');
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
    if (poster.src.includes('/loops/')) poster.src = './art/' + anchor + '.webp';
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
    anticipate(next) {
      if (!awake || !live?.loop || pending || next === anchor || navigator.connection?.saveData) return;
      prepare(anchor + '-' + next);
    },
    pose(next) {
      goal = next;
      refresh();
    }
  };
}
