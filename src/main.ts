import './style.css';
import './shared.css';
import { animate, saveData, type View } from './character';
import { frameTransition } from './frame';
import { mountProjects } from './showcase';
import { mountResume } from './resume';

const studio = document.querySelector<HTMLElement>('.studio')!;
const reply = document.querySelector<HTMLElement>('#reply')!;
const content = document.querySelector<HTMLElement>('.reply-content')!;
const title = document.querySelector<HTMLElement>('#topic-title')!;
const choices = document.querySelectorAll<HTMLButtonElement>('[data-topic]');
const dismiss = document.querySelector<HTMLButtonElement>('#dismiss')!;
const scene = document.querySelector<HTMLElement>('.scene')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const headings = {
  about: 'About me',
  contact: 'Contact & Resume',
  work: 'Skills & Projects',
};
type Topic = keyof typeof headings;

let current: View = 'home';
let returnFocus: HTMLButtonElement | undefined;
let showcase: ReturnType<typeof mountProjects> | undefined;

function mountCharacter() {
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(location.search);
    const look = params.get('look');
    const concept = params.get('portrait');
    const study = look === 'graphite' || look === 'ink' || look === 'points';
    const portrait = concept === 'a' || concept === 'b';
    if (study || portrait || concept === 'graphite') {
      scene.className = 'avatar-stage';
      scene.innerHTML = '<img class="avatar-fallback" alt="" width="1254" height="1254" />';
      if (study) {
        delete studio.dataset.pencil;
        void import('../docs/looks/preview').then(({ previewLook }) => previewLook(studio, look));
      } else if (portrait) {
        delete studio.dataset.pencil;
        delete studio.dataset.look;
        void import('../docs/portraits/preview').then(({ previewPortrait }) => previewPortrait(concept));
      } else {
        void import('../docs/portraits/graphite').then(({ previewGraphite }) => previewGraphite(scene));
      }
      return;
    }
  }
  return animate(scene);
}

const cast = mountCharacter();
mountResume();
const transition = frameTransition(studio);

function prepareProjects() {
  return showcase ??= mountProjects(content, saveData ? 0 : 2);
}

// Move the first layout and cover decodes out of the turn toward the desk.
if (window.requestIdleCallback && !saveData) window.requestIdleCallback(prepareProjects);

export function show(view: View, opener?: HTMLButtonElement) {
  const previous = current;
  if (previous === 'work') showcase?.pause();
  const settle = transition(view);
  current = view;
  studio.dataset.view = view;
  reply.hidden = view === 'home';
  for (const button of choices) {
    const active = button.dataset.topic === view;
    button.setAttribute('aria-expanded', String(active));
    if (active) returnFocus = opener ?? button;
  }
  for (const panel of content.querySelectorAll<HTMLElement>('.response')) {
    panel.hidden = panel.id !== view;
  }
  if (view === 'work') prepareProjects().skills.reset();
  if (previous === 'home' && view === 'work' && !reducedMotion.matches) {
    // Keep idle playing until the first grid paint has finished.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (current === view) cast?.pose(view);
    }));
  } else {
    cast?.pose(view);
  }
  settle?.();
  if (view === 'home') {
    returnFocus?.focus({ preventScroll: true });
    return;
  }
  title.textContent = headings[view];
  content.scrollTop = 0;
  if (view === 'work' && returnFocus?.matches(':focus-visible')) showcase?.skills.focus();
  else title.focus({ preventScroll: true });
}

for (const button of [...choices, dismiss]) {
  const topic = (button.dataset.topic ?? 'home') as View;
  const destination = () => current === topic ? 'home' : topic;
  if (button !== dismiss) button.setAttribute('aria-expanded', 'false');
  button.addEventListener('pointerenter', () => cast?.anticipate(destination()));
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) cast?.anticipate(destination());
  });
  button.addEventListener('click', () => show(destination()));
}
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.defaultPrevented || document.fullscreenElement) return;
  if (current !== 'home') show('home');
});

const initialTopic = new URLSearchParams(location.search).get('topic');
if (initialTopic && Object.hasOwn(headings, initialTopic)) show(initialTopic as Topic);
