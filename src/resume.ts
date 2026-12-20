import './resume.css';

// Both portraits use the same contact panel. Opening the document leaves the
// underlying conversation and its scroll position intact.
export function mountResume() {
  const preview = document.querySelector<HTMLButtonElement>('#preview')!;
  const dialog = document.querySelector<HTMLDialogElement>('#resume')!;
  const paper = dialog.querySelector<HTMLElement>('.paper')!;
  const page = paper.querySelector('img')!;
  const zoom = dialog.querySelector<HTMLButtonElement>('#zoom')!;
  const label = zoom.querySelector('span')!;

  function setZoom(enlarged: boolean) {
    dialog.classList.toggle('enlarged', enlarged);
    label.textContent = enlarged ? 'Fit width' : 'Zoom in';
    zoom.title = label.textContent;
  }

  preview.addEventListener('click', () => {
    setZoom(false);
    dialog.showModal();
    paper.scrollTo(0, 0);
  });
  dialog.querySelector('#close-resume')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    // Let the browser dismiss the modal without also closing Contact.
    if (event.key === 'Escape') event.stopPropagation();
  });

  function toggleZoom(tap?: MouseEvent) {
    // On small screens the centered window also grows when zoomed.
    // Keep the tapped word in place, or keep the top line for the toolbar.
    const before = page.getBoundingClientRect();
    const x = tap ? tap.clientX - before.left : 0;
    const y = tap ? tap.clientY - before.top : paper.scrollTop;
    setZoom(!dialog.classList.contains('enlarged'));
    const scale = page.getBoundingClientRect().width / before.width;
    const bounds = paper.getBoundingClientRect();
    paper.scrollTo(x * scale - (tap ? tap.clientX - bounds.left : 0),
      y * scale - (tap ? tap.clientY - bounds.top : 0));
  }
  zoom.addEventListener('click', () => toggleZoom());
  page.addEventListener('click', toggleZoom);
  page.addEventListener('error', () => {
    zoom.hidden = true;
    paper.textContent = 'Preview unavailable. Download the PDF to read my résumé.';
  });
}
