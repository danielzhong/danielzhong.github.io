const pencilLine = `<svg class="pencil-line" aria-hidden="true" viewBox="0 0 440 10" preserveAspectRatio="none">
  <path d="M3 6Q160 3 230 5Q314 6 438 2M18 7L137 5L392 4"/>
</svg>`;

export function drawDialogue(studio: HTMLElement) {
  const look = studio.dataset.look;
  const title = studio.querySelector('h1')!;
  if (look === 'graphite') {
    title.querySelector('em')!.insertAdjacentHTML('beforeend', `
      <svg class="stroke" aria-hidden="true" viewBox="0 0 310 40" preserveAspectRatio="none">
        <path d="M3 29Q149 2 302 9C237 7 132 20 64 34Q148 15 308 15"/>
      </svg>`);
  }
  for (const [i, item] of studio.querySelectorAll<HTMLButtonElement>('[data-topic]').entries()) {
    item.insertAdjacentHTML('afterbegin', `<span class="number" aria-hidden="true">0${i + 1}</span>`);
    item.insertAdjacentHTML('beforeend', `<svg class="forward" aria-hidden="true" viewBox="0 0 42 20">
        <path d="${look === 'graphite' ? 'M2 12Q15 8 39 9L26 2M39 9L27 18M32 9L4 13' : 'M1 10h39L30 1M40 10l-10 9'}"/>
      </svg>${look === 'graphite' ? pencilLine : ''}`);
  }
}
