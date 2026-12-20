import '../../src/style.css';
import '../../src/shared.css';
import './paper.css';
import homepage from '../../index.html?raw';
import { frameTransition } from '../../src/frame';
import { mountProjects } from '../../src/showcase';
import { mountResume } from '../../src/resume';
import { animate } from './character.js';
import { mountHighlights } from './highlights.js';

const $ = selector => document.querySelector(selector);
const studio = $('.studio');
// Reuse the complete dialogue so the two portraits share its artwork,
// accessible controls and content.
const original = document.createElement('template');
original.innerHTML = homepage;
studio.before(original.content.querySelector('.symbols'));
studio.append(original.content.querySelector('.chat'));
const nav = $('.choices');
const reply = $('#reply');
mountResume();

const scene = $('.scene');
const cast = animate(scene);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const transition = frameTransition(studio);
const labels = {about: 'About me', work: 'Skills & Projects', contact: 'Contact & Resume'};
let projects;
let selected;
function prepareProjects() {
  if (projects) return;
  const scroller = $('.reply-content');
  projects = mountProjects(scroller);
  if (!('IntersectionObserver' in window)) return;

  // Native lazy loading reaches several spreads past this small scrollport.
  // Keep large GIFs out of the opening turn, including hidden gallery slides.
  const covers = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      covers.unobserve(target);
      target.src = target.dataset.cover;
      delete target.dataset.cover;
    }
  }, {root: scroller, rootMargin: '80px 0px'});
  let warm = navigator.connection?.saveData ? 0 : 2;
  for (const image of scroller.querySelectorAll('#project-list img')) {
    if (warm && !image.hidden) {
      warm--;
      image.loading = 'eager';
      image.decode().catch(() => {});
    } else {
      image.dataset.cover = image.getAttribute('src');
      image.removeAttribute('src');
      covers.observe(image);
    }
  }
}
// Assemble the project cards when idle, outside the first turn toward the
// laptop. Project videos keep preload="none".
if (window.requestIdleCallback && !navigator.connection?.saveData) {
  window.requestIdleCallback(prepareProjects);
}

function show(view, highlight) {
  const previous = studio.dataset.view;
  if (previous === 'work') {
    projects?.pause();
    $('#work .picked')?.classList.remove('picked');
  }
  const settle = transition(view);
  studio.dataset.view = view;
  for (const button of nav.children) {
    const active = button.dataset.topic === view;
    button.setAttribute('aria-expanded', String(active));
    if (active) selected = button;
  }
  reply.hidden = view === 'home';
  if (!reply.hidden) {
    $('#topic-title').textContent = labels[view];
    for (const panel of reply.querySelectorAll('.response')) panel.hidden = panel.id !== view;
    if (view === 'work') {
      prepareProjects();
      projects.skills.reset();
    }
    $('.reply-content').scrollTop = 0;
  }
  if (previous === 'home' && view === 'work' && !reduced.matches) {
    // Keep idle playing through the first grid paint so the desk clip
    // doesn't skip its opening drawings while the browser lays out cards.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (studio.dataset.view === view) cast.pose(view);
    }));
  } else {
    cast.pose(view);
  }
  settle?.();
  if (reply.hidden) {
    selected?.focus({preventScroll:true});
    return;
  }
  if (highlight) {
    selected = highlight.button;
    const card = $('#project-list').children[highlight.index];
    const heading = card.querySelector('h4');
    card.classList.add('picked');
    const scroller = $('.reply-content');
    scroller.scrollTop = card.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  } else {
    $('#topic-title').focus({preventScroll:true});
  }
}

function destination(topic) {
  return studio.dataset.view === topic ? 'home' : topic;
}

for (const button of [...nav.children, $('#dismiss')]) {
  const anticipate = () => cast.anticipate(destination(button.dataset.topic || 'home'));
  button.addEventListener('pointerenter', anticipate);
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) anticipate();
  });
}
nav.addEventListener('click', event => {
  const topic = event.target.closest('button')?.dataset.topic;
  if (topic) show(destination(topic));
});
$('#dismiss').onclick = () => show('home');
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.defaultPrevented && !document.fullscreenElement)
    show('home');
});
mountHighlights($('.welcome'), highlight => show('work', highlight));
const initialTopic = new URLSearchParams(location.search).get('topic');
show(Object.hasOwn(labels, initialTopic) ? initialTopic : 'home');
