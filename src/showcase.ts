import { coverUrl, projects, type Project } from './data/projects';
import { renderDetail } from './projectDetail';
import { mountSkills } from './skills';
import './folio.css';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Native lazy loading reaches far beyond this small, nested scroll area.
function observeCovers(scroller: HTMLElement) {
  if (!('IntersectionObserver' in window)) return null;
  return new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const image = entry.target as HTMLImageElement;
      image.src = image.dataset.src!;
      observer.unobserve(image);
    }
  }, { root: scroller });
}

function projectCard(project: Project, mobile: boolean) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'project';
  card.setAttribute('aria-controls', 'project-detail');

  const cover = new Image();
  cover.alt = '';
  cover.decoding = 'async';
  cover.fetchPriority = 'low';
  // Keep the multi-megabyte GIFs in project details on phones.
  const src = mobile && project.mobileCover ? project.mobileCover : coverUrl(project);
  cover.dataset.src = mobile || reducedMotion.matches ? src.replace(/\.gif$/, '.webp') : src;
  if (project.fitCover) cover.className = 'fit-cover';

  const title = document.createElement('span');
  title.className = 'project-name';
  title.textContent = project.shortTitle ?? project.title;

  const stack = document.createElement('span');
  stack.className = 'stack';
  stack.textContent = project.stack.join(' · ');
  card.append(cover, title, stack);
  return card;
}

type CoverOptions = { mobile: boolean; saveData?: boolean; portrait?: Promise<void> };

function loadCovers(scroller: HTMLElement, covers: HTMLImageElement[], options: CoverOptions) {
  const observer = observeCovers(scroller);
  const eager = options.mobile ? 1 : options.saveData ? 0 : 2;
  let timeout: number | undefined;
  let observing = false;
  if (options.mobile) covers[0].fetchPriority = 'high';
  for (const image of covers.slice(0, eager)) image.src = image.dataset.src!;

  function loadRest() {
    if (observing) return;
    observing = true;
    clearTimeout(timeout);
    scroller.removeEventListener('scroll', loadRest);
    for (const image of covers.slice(eager)) {
      if (observer) observer.observe(image);
      else image.src = image.dataset.src!;
    }
  }

  // On phones, reserve the first requests for the portrait and the first
  // cover. Scrolling or filtering takes priority over a stalled download.
  if (options.mobile) {
    scroller.addEventListener('scroll', loadRest, { passive: true });
    timeout = window.setTimeout(loadRest, 2500);
    void Promise.allSettled([options.portrait, covers[0].decode()]).then(loadRest);
  } else loadRest();
  return loadRest;
}

export function mountProjects(scroller: HTMLElement, options: CoverOptions) {
  const browser = document.querySelector<HTMLElement>('#project-browser')!;
  const list = document.querySelector<HTMLElement>('#project-list')!;
  const detail = document.querySelector<HTMLElement>('#project-detail')!;
  const back = document.querySelector<HTMLButtonElement>('#project-back')!;
  const filters = document.querySelector<HTMLElement>('.filters')!;
  const heading = document.querySelector<HTMLElement>('#projects-title')!;
  const status = document.querySelector<HTMLElement>('#project-status')!;
  const thought = document.querySelector<HTMLElement>('.thought')!;
  let previous: { card: HTMLButtonElement; top: number } | undefined;

  const cards = projects.map(project => {
    const card = projectCard(project, options.mobile);
    card.addEventListener('click', () => {
      previous = { card, top: scroller.scrollTop };
      renderDetail(detail, project);
      setDetail(true);
      scroller.scrollTop = 0;
      back.focus({ preventScroll: true });
    });
    return card;
  });
  list.append(...cards);
  const loadRest = loadCovers(scroller, cards.map(card => card.querySelector('img')!), options);

  const skills = mountSkills(skill => {
    let count = 0;
    cards.forEach((card, i) => {
      card.hidden = !!skill && !projects[i].stack.includes(skill);
      if (!card.hidden) count++;
    });
    if (skill) loadRest();
    status.textContent = [skill, count, count === 1 ? 'project' : 'projects'].join(' ').trim();
    if (skill) thought.dataset.skill = skill;
    else delete thought.dataset.skill;
    scroller.scrollTop = 0;
  });

  function setDetail(open: boolean) {
    browser.hidden = filters.hidden = heading.hidden = open;
    detail.hidden = back.hidden = !open;
  }

  function closeDetail(restore: boolean) {
    if (!previous) return;
    detail.querySelector('video')?.pause();
    detail.replaceChildren();
    setDetail(false);
    if (restore) {
      scroller.scrollTop = previous.top;
      previous.card.focus({ preventScroll: true });
    }
    previous = undefined;
  }

  back.addEventListener('click', () => closeDetail(true));
  return {
    leave() {
      closeDetail(false);
      skills.reset();
    },
    escape() {
      if (!previous) return skills.collapse();
      closeDetail(true);
      return true;
    },
  };
}
