import '@fontsource-variable/dm-sans';
import './preview.css';
import steel from './steel.webp';
import teal from './teal.webp';

const concepts = {
  a: { src: steel, label: 'A · Steel blue knit' },
  b: { src: teal, label: 'B · Deep teal knit' },
};

export function previewPortrait(initial: keyof typeof concepts) {
  document.querySelector('.welcome')!.innerHTML =
    '<h1>Hey, I’m Daniel! <span class="wave" aria-hidden="true">👋</span></h1><p>What would you like to know?</p>';
  const image = document.querySelector<HTMLImageElement>('.avatar-fallback')!;
  const picker = document.createElement('div');
  picker.className = 'portrait-picker';
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Preview a portrait');

  function select(key: keyof typeof concepts) {
    image.src = concepts[key].src;
    image.dataset.concept = key;
    for (const button of picker.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.value === key));
    }
    const url = new URL(location.href);
    url.searchParams.set('portrait', key);
    history.replaceState(history.state, '', url);
  }

  for (const key of ['a', 'b'] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = key;
    button.textContent = key.toUpperCase();
    button.title = concepts[key].label;
    button.setAttribute('aria-label', button.title);
    button.addEventListener('click', () => select(key));
    picker.append(button);
  }
  document.querySelector('.welcome')!.append(picker);
  select(initial);
}
