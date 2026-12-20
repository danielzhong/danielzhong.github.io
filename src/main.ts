import './style.css';
import './shared.css';
import './graphite.css';
import '@fontsource-variable/caveat';
import { frameTransition } from './frame';
import { mountProjects } from './showcase';
import { mountResume } from './resume';

const studio = document.querySelector<HTMLElement>('.studio')!;
const reply = document.querySelector<HTMLElement>('#reply')!;
const content = document.querySelector<HTMLElement>('.reply-content')!;
const title = document.querySelector<HTMLElement>('#topic-title')!;
const choices = document.querySelectorAll<HTMLButtonElement>('[data-topic]');
const avatarStage = document.querySelector<HTMLElement>('.avatar-stage')!;
const avatarMotion = document.querySelector<HTMLVideoElement>('.avatar-motion')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const headings = {
  about: 'About me',
  contact: 'Contact & Resume',
  work: 'Skills & Projects',
};
type Topic = keyof typeof headings;
type View = Topic | 'home';

let current: View = 'home';
let returnFocus: HTMLButtonElement | undefined;
let showcase: ReturnType<typeof mountProjects> | undefined;

if (import.meta.env.DEV) {
  const params = new URLSearchParams(location.search);
  const look = params.get('look');
  const concept = params.get('portrait');
  if (look === 'graphite' || look === 'ink' || look === 'points') {
    delete studio.dataset.pencil;
    void import('../docs/looks/preview').then(({ previewLook }) => previewLook(studio, look));
  } else if (concept === 'a' || concept === 'b') {
    delete studio.dataset.pencil;
    delete studio.dataset.look;
    void import('../docs/portraits/preview').then(({ previewPortrait }) => previewPortrait(concept));
  }
}

function syncAvatarMotion() {
  if (reducedMotion.matches || current !== 'home' || !studio.hasAttribute('data-pencil')) {
    avatarMotion.pause();
    avatarStage.classList.remove('is-moving');
    return;
  }
  void avatarMotion.play().then(() => avatarStage.classList.add('is-moving')).catch(() => {
    avatarStage.classList.remove('is-moving');
  });
}

reducedMotion.addEventListener('change', syncAvatarMotion);
mountResume();
const transition = frameTransition(studio);

function show(view: View) {
  if (current === 'work') showcase?.pause();
  const settle = transition(view);
  current = view;
  syncAvatarMotion();
  studio.dataset.view = view;
  reply.hidden = view === 'home';
  for (const button of choices) {
    const active = button.dataset.topic === view;
    button.setAttribute('aria-expanded', String(active));
    if (active) returnFocus = button;
  }
  for (const panel of content.querySelectorAll<HTMLElement>('.response')) {
    panel.hidden = panel.id !== view;
  }
  if (view === 'work') {
    showcase ??= mountProjects(content);
    showcase.skills.reset();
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

for (const button of choices) {
  const topic = button.dataset.topic as Topic;
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => show(current === topic ? 'home' : topic));
}
document.querySelector('#dismiss')!.addEventListener('click', () => show('home'));
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.defaultPrevented || document.fullscreenElement) return;
  if (current !== 'home') show('home');
});

const initialTopic = new URLSearchParams(location.search).get('topic');
if (initialTopic && Object.hasOwn(headings, initialTopic)) show(initialTopic as Topic);
else syncAvatarMotion();
