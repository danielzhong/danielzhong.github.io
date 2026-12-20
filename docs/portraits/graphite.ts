import './graphite.css';

// Archived single-pose study, available only at /?portrait=graphite in dev.
export function previewGraphite(stage: HTMLElement) {
  stage.querySelector('img')!.src = '/assets/daniel-graphite.webp';
  const motion = document.createElement('video');
  motion.className = 'avatar-motion';
  motion.muted = motion.loop = motion.playsInline = true;
  motion.src = '/assets/daniel-graphite-idle.mp4';
  stage.append(motion);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function sync() {
    if (reduced.matches) motion.pause();
    else void motion.play().catch(() => {});
  }
  motion.addEventListener('playing', () => stage.classList.add('is-moving'));
  motion.addEventListener('pause', () => stage.classList.remove('is-moving'));
  reduced.addEventListener('change', sync);
  sync();
}
