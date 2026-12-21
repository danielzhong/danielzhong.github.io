import './skills.css';

const shortcuts = ['C++', 'WebGPU', 'Vulkan', 'CUDA'];
const groups = {
  Graphics: ['WebGPU', 'Vulkan', 'OpenGL', 'CUDA', 'GLSL', 'HLSL'],
  Languages: ['C++', 'C#', 'TypeScript', 'Python'],
  'Engines & tools': ['Unity', 'Unreal Engine', 'Houdini', 'Maya', 'Qt', 'RenderDoc', 'Nsight'],
};

export function mountSkills(onChange: (skill: string) => void) {
  const filters = document.querySelector<HTMLElement>('.filters')!;
  const panel = document.querySelector<HTMLElement>('#skill-sheet')!;
  const more = document.querySelector<HTMLButtonElement>('#more-skills')!;
  const label = more.querySelector<HTMLElement>('.selected-skill')!;
  const compactLabel = document.querySelector<HTMLElement>('#projects-title small')!;
  const buttons: HTMLButtonElement[] = [];
  let active = '';

  function expand(open: boolean) {
    panel.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
    if (open) panel.closest('.reply-content')!.scrollTop = 0;
  }

  function select(skill: string) {
    active = skill;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.value === active));
    }
    const extra = shortcuts.includes(active) ? '' : active;
    label.textContent = compactLabel.textContent = extra;
    more.classList.toggle('selected', Boolean(extra));
    expand(false);
    onChange(active);
  }

  function filterButton(skill: string) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = skill;
    button.textContent = skill || 'All';
    button.setAttribute('aria-controls', 'project-list');
    button.addEventListener('click', () => {
      if (panel.contains(button)) more.focus({ preventScroll: true });
      select(active === skill ? '' : skill);
    });
    buttons.push(button);
    return button;
  }

  filters.prepend(...['', ...shortcuts].map(filterButton));
  for (const [name, skills] of Object.entries(groups)) {
    const category = document.createElement('dt');
    category.textContent = name;
    const options = document.createElement('dd');
    options.append(...skills.map(filterButton));
    panel.append(category, options);
  }

  more.addEventListener('click', () => expand(panel.hidden));
  select('');
  return {
    reset() { select(''); },
    collapse() {
      if (panel.hidden) return false;
      expand(false);
      more.focus({ preventScroll: true });
      return true;
    },
  };
}
