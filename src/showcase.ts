import { coverUrl, projects, type Project } from './data/projects';
import { renderDetail } from './projectDetail';
import { mountSkills } from './skills';
import './folio.css';

const stillCovers = matchMedia('(hover: none), (prefers-reduced-motion: reduce)');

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

function projectCard(project: Project, observer: IntersectionObserver | null) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'project';
  card.setAttribute('aria-controls', 'project-detail');

  const cover = new Image();
  cover.alt = '';
  cover.decoding = 'async';
  cover.fetchPriority = 'low';
  // Keep the multi-megabyte GIFs in project details on phones.
  const src = coverUrl(project);
  const thumbnail = stillCovers.matches ? src.replace(/\.gif$/, '.webp') : src;
  if (project.fitCover) cover.className = 'fit-cover';
  if (observer) {
    cover.dataset.src = thumbnail;
    observer.observe(cover);
  } else {
    cover.src = thumbnail;
  }

  const title = document.createElement('span');
  title.className = 'project-name';
  title.textContent = project.shortTitle ?? project.title;

  const stack = document.createElement('span');
  stack.className = 'stack';
  stack.textContent = project.stack.join(' · ');
  card.append(cover, title, stack);
  return card;
}

export function mountProjects(scroller: HTMLElement, warmCovers: number) {
  const browser = document.querySelector<HTMLElement>('#project-browser')!;
  const list = document.querySelector<HTMLElement>('#project-list')!;
  const detail = document.querySelector<HTMLElement>('#project-detail')!;
  const back = document.querySelector<HTMLButtonElement>('#project-back')!;
  const filters = document.querySelector<HTMLElement>('.filters')!;
  const heading = document.querySelector<HTMLElement>('#projects-title')!;
  const status = document.querySelector<HTMLElement>('#project-status')!;
  const thought = document.querySelector<HTMLElement>('.thought')!;
  let previous: { card: HTMLButtonElement; top: number } | undefined;

  const observer = observeCovers(scroller);
  const cards = projects.map((project, index) => {
    const card = projectCard(project, index < warmCovers ? null : observer);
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

  const skills = mountSkills(skill => {
    let count = 0;
    cards.forEach((card, i) => {
      card.hidden = !!skill && !projects[i].stack.includes(skill);
      if (!card.hidden) count++;
    });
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
