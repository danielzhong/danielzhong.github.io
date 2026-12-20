import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces/standard.css';
import '@fontsource-variable/caveat';
import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/space-grotesk';
import './layout.css';
import './graphite.css';
import { drawDialogue } from './dialogue';
import './ink.css';
import './points.css';
import graphite from './graphite.png';
import ink from './ink.png';
import points from './points.png';

const illustrations = { graphite, ink, points };
type Look = keyof typeof illustrations;

export function previewLook(studio: HTMLElement, look: Look) {
  studio.dataset.look = look;
  studio.querySelector('.welcome')!.innerHTML =
    '<h1>Hi, I’m <em>Daniel<span>.</span></em></h1><p>What would you like to know?</p>';
  drawDialogue(studio);
  const stage = studio.querySelector<HTMLElement>('.avatar-stage')!;
  const portrait = stage.querySelector('img')!;
  portrait.src = illustrations[look];
  if (look === 'points') {
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || studio.dataset.view !== 'home') return;
      const bounds = stage.getBoundingClientRect();
      stage.style.setProperty('--x', (event.clientX - bounds.left) + 'px');
      stage.style.setProperty('--y', (event.clientY - bounds.top) + 'px');
    };
    studio.addEventListener('pointermove', move, { passive: true });
    studio.addEventListener('pointerleave', () => stage.style.removeProperty('--x'));
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(studio).backgroundColor);

  // The artwork stays free of preview controls. The index also works without a keyboard.
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat ||
        studio.dataset.view !== 'home' || !['1','2','3'].includes(event.key)) return;
    const next = Object.keys(illustrations)[Number(event.key) - 1];
    if (next !== look) location.search = '?look=' + next;
  });
}
