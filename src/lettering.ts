const labels = ['C++', 'GPU Programming', 'WebGPU', 'Vulkan', 'CUDA', 'GLSL'];

// Cycle through skills while the character is typing.
export function mountLettering(scene: HTMLElement) {
  const thought = scene.querySelector<HTMLElement>('.thought')!;
  const label = thought.querySelector('span')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  thought.addEventListener('animationiteration', event => {
    if (event.target === thought) label.textContent = labels[++index % labels.length];
  });
  return (visible: boolean) => {
    if (scene.classList.toggle('coding', visible)) {
      index = reduced.matches ? 1 : 0;
      label.textContent = labels[index];
    }
  };
}
