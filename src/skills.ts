import { projects } from './data/projects';
import './skills.css';

// The skill index is the first item in the same scroll area as the gallery.
export function mountSkills(scroller: HTMLElement, cards: HTMLElement[]) {
  const studio = scroller.closest<HTMLElement>('.studio')!;
  const sheet = scroller.querySelector<HTMLElement>('#work .skill-sheet')!;
  const thought = studio.querySelector<HTMLElement>('.thought');
  const prefix = studio.querySelector<HTMLElement>('.skill-prefix')!;
  const selected = studio.querySelector<HTMLElement>('.applied-skill')!;
  const count = studio.querySelector<HTMLElement>('#project-count')!;
  const clear = studio.querySelector<HTMLButtonElement>('.clear-skill')!;
  const available = new Set(projects.flatMap(project => project.stack));
  const buttons: HTMLButtonElement[] = [];
  let active: HTMLButtonElement | undefined;

  function filter(button?: HTMLButtonElement) {
    active?.setAttribute('aria-pressed', 'false');
    active = button;
    active?.setAttribute('aria-pressed', 'true');
    const name = active?.value;
    let total = 0;
    cards.forEach((card, index) => {
      card.hidden = !!name && !projects[index].stack.includes(name);
      if (card.hidden) card.querySelector('video')?.pause();
      else total++;
    });
    prefix.hidden = !!name;
    selected.hidden = !name;
    selected.textContent = name ? name + '\u00a0' : '';
    count.textContent = String(total);
    clear.hidden = !name;
    if (thought) {
      if (name) thought.dataset.skill = name;
      else delete thought.dataset.skill;
    }
    scroller.scrollTop = 0;
  }

  // Tools without a matching project are still skills, but have no action.
  for (const row of sheet.querySelectorAll('dd')) {
    const names = row.textContent.split(',').map(name => name.trim());
    row.replaceChildren();
    for (const name of names) {
      if (!available.has(name)) {
        const text = document.createElement('span');
        text.textContent = name;
        row.append(text);
        continue;
      }
      const item = document.createElement('button');
      item.type = 'button';
      item.textContent = item.value = name;
      item.title = 'Filter projects by ' + name;
      item.setAttribute('aria-pressed', 'false');
      item.setAttribute('aria-controls', 'project-list');
      item.addEventListener('click', event => {
        filter(active === item ? undefined : item);
        // Keep keyboard focus visible. On touch, make room for the result
        // if there's less than a cover's worth of space below the list.
        if (active && event.detail && scroller.clientHeight - sheet.offsetHeight < 220) {
          scroller.scrollTop = sheet.offsetHeight;
        }
      });
      row.append(item);
      buttons.push(item);
    }
  }
  clear.addEventListener('click', () => {
    const last = active;
    filter();
    last?.focus({ preventScroll: true });
  });

  return {
    reset() { if (active) filter(); },
    focus() { buttons[0]?.focus({ preventScroll: true }); },
  };
}
