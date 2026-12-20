import homepage from '../../index.html?raw';
import { mountHighlights } from './highlights.js';
import './paper.css';

// Use the production markup, player and navigation for all four scenes.
const original = document.createElement('template');
original.innerHTML = homepage;
const studio = original.content.querySelector('.studio');
document.body.prepend(original.content.querySelector('.symbols'), studio);

const art = new URLSearchParams(location.search).get('art');
if (art === 'pen' || art === 'pen-dark') {
  const scene = studio.querySelector('.scene');
  scene.classList.add('pen-study');
  scene.dataset.art = art;
}

const { show } = await import('../../src/main');
const scroller = studio.querySelector('.reply-content');
const clearHighlight = () => scroller.querySelector('.picked')?.classList.remove('picked');
studio.addEventListener('click', clearHighlight, true);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') clearHighlight();
});
mountHighlights(studio.querySelector('.welcome'), ({ index, button }) => {
  show('work', button);
  const card = studio.querySelector('#project-list').children[index];
  const heading = card.querySelector('h4');
  card.classList.add('picked');
  scroller.scrollTop = card.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
});
