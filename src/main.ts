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
const headings = {
  about: 'About me',
  contact: 'Contact & Resume',
  work: 'Skills & Projects',
};
type Topic = keyof typeof headings;

let current: View = 'home';
let returnFocus: HTMLButtonElement | undefined;
let showcase: ReturnType<typeof mountProjects> | undefined;

const cast = animate(scene);
mountResume();
const transition = frameTransition(studio);

const mobile = matchMedia('(max-width: 500px), (hover: none)').matches;
function prepareProjects(portrait?: Promise<void>) {
  return showcase ??= mountProjects(content, { mobile, saveData, portrait });
}

// Idle CPU time doesn't mean spare bandwidth on a phone.
if (window.requestIdleCallback && !saveData && !mobile) {
  window.requestIdleCallback(() => prepareProjects());
}

function show(view: View, userGesture = false) {
  if (current === 'work') showcase?.leave();
  // Start decoding before laying out the reply, including the project grid.
  const portrait = cast.pose(view, userGesture);
  const settle = transition(view);
  current = view;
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
  if (view === 'work') prepareProjects(portrait);
  settle?.();
  if (view === 'home') {
    returnFocus?.focus({ preventScroll: true });
    return;
  }
  title.textContent = headings[view];
  content.scrollTop = 0;
  title.focus({ preventScroll: true });
}

for (const button of [...choices, dismiss]) {
  const topic = (button.dataset.topic ?? 'home') as View;
  const destination = () => current === topic ? 'home' : topic;
  if (button !== dismiss) button.setAttribute('aria-expanded', 'false');
  button.addEventListener('pointerenter', () => cast.anticipate(destination()));
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) cast.anticipate(destination());
  });
  button.addEventListener('click', event => show(destination(), event.isTrusted));
}
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.defaultPrevented || document.fullscreenElement) return;
  if (current === 'work' && showcase?.escape()) return;
  if (current !== 'home') show('home');
});

const initialTopic = new URLSearchParams(location.search).get('topic');
if (initialTopic && Object.hasOwn(headings, initialTopic)) show(initialTopic as Topic);
