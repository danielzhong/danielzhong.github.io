// Measure once on each side of a switch. Only the outline, prompts and
// portrait move, so the browser lays out the project grid at its final size.
export function frameTransition(studio: HTMLElement) {
  const layers = Array.from(studio.querySelectorAll<HTMLElement | SVGSVGElement>(
    '.balloon, .choices, .scene, .avatar-stage',
  ));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let running: Animation[] = [];

  return (next: string) => {
    if (!studio.hasAttribute('data-pencil') || reduced.matches ||
        (studio.dataset.view === 'work') === (next === 'work')) return;

    const before = layers.map(layer => layer.getBoundingClientRect());
    return () => {
      // A second choice can interrupt a turn. Start at the visible position.
      running.forEach(animation => animation.cancel());
      const after = layers.map(layer => layer.getBoundingClientRect());
      running = layers.map((layer, i) => {
        const a = before[i], b = after[i];
        const x = a.left - b.left, y = a.top - b.top;
        const sx = a.width / b.width, sy = a.height / b.height;
        return layer.animate([
          { transformOrigin: '0 0', transform: `translate(${x}px,${y}px) scale(${sx},${sy})` },
          { transformOrigin: '0 0', transform: 'none' },
        ], { duration: 480, easing: 'cubic-bezier(.25,.7,.22,1)' });
      });
    };
  };
}
