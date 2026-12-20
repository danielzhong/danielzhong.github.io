import { projects } from '../../src/data/projects';
import './highlights.css';

// Two opt-in studies share the project list's images, order and destinations.
export function mountHighlights(welcome, openProject) {
  const layout = new URLSearchParams(location.search).get('work');
  if (layout !== 'prints' && layout !== 'feature') return;

  const gallery = document.createElement('section');
  gallery.className = 'highlights';
  gallery.setAttribute('aria-label', 'Selected projects');
  const prints = [];
  projects.forEach(({ featuredLabel, image, title }, index) => {
    if (!featuredLabel || !image) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'print';
    button.setAttribute('aria-label', 'View ' + title);
    button.setAttribute('aria-controls', 'reply');
    const cover = new Image();
    cover.alt = '';
    cover.src = image;
    cover.decoding = 'async';
    const caption = document.createElement('span');
    caption.textContent = layout === 'prints' ? featuredLabel : title;
    button.append(cover, caption);
    button.addEventListener('click', () => openProject({index, button}));
    prints.push(button);
    gallery.append(button);
  });
  if (!prints.length) return;
  welcome.closest('.studio').dataset.highlights = layout;
  welcome.append(gallery);
  if (layout === 'prints' || prints.length === 1) return;

  let current = 0;
  function move(step) {
    current = (current + step + prints.length) % prints.length;
    prints.forEach((print, i) => { print.hidden = i !== current; });
  }
  move(0);
  gallery.setAttribute('aria-live', 'polite');
  for (const step of [-1, 1]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = step < 0 ? 'prev-print' : 'next-print';
    button.setAttribute('aria-label', step < 0 ? 'Previous project' : 'Next project');
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 32 22"><path d="M3 12Q13 10 29 10M19 2L30 10 19 20M29 11 22 17"/></svg>';
    button.addEventListener('click', () => move(step));
    gallery.append(button);
  }
  gallery.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
    prints[current].focus({preventScroll:true});
  });
  let start;
  gallery.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  gallery.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)) {
      if (event.cancelable) event.preventDefault();
      move(dx < 0 ? 1 : -1);
    } else if (event.cancelable && Math.hypot(dx, dy) < 10) {
      // A quick tap immediately after a swipe can lose the synthetic click.
      const button = event.target.closest('button');
      if (!button) return;
      event.preventDefault();
      button.click();
    }
  });
}
