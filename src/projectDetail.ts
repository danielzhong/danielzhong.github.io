import type { Project } from './data/projects';

function link(label: string, href: string) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.textContent = label;
  anchor.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#arrow"/></svg>');
  return anchor;
}

function player(project: Project, src: string) {
  const frame = document.createElement('div');
  frame.className = 'video-frame';
  const video = document.createElement('video');
  video.poster = src.replace('.mp4', '.webp');
  video.playsInline = true;
  video.preload = 'none';
  video.setAttribute('aria-label', project.title + ' gameplay');
  const mp4 = document.createElement('source');
  mp4.type = 'video/mp4';
  mp4.src = src;
  const webm = document.createElement('source');
  webm.type = 'video/webm; codecs="vp9, opus"';
  webm.src = src.replace('.mp4', '.webm');
  video.append(mp4, webm);

  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'start-video';
  play.setAttribute('aria-label', 'Play ' + project.title);
  play.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4v16l13-8Z" fill="currentColor"/></svg>';
  const fallback = document.createElement('div');
  fallback.className = 'playback-error';
  fallback.hidden = true;
  fallback.append('Video unavailable here. ', link(project.videoLink ? 'Try Google Drive' : 'Open video', project.videoLink ?? src));

  function failed() {
    play.hidden = true;
    fallback.hidden = false;
  }
  video.addEventListener('error', failed);
  webm.addEventListener('error', failed);
  play.addEventListener('click', () => {
    play.hidden = true;
    video.controls = true;
    video.focus({ preventScroll: true });
    video.play().catch((error: DOMException) => {
      if (error.name === 'NotSupportedError') failed();
      else if (error.name !== 'AbortError') {
        video.controls = false;
        play.hidden = false;
      }
    });
  });
  video.addEventListener('playing', () => { fallback.hidden = true; });
  frame.append(video, play, fallback);
  return frame;
}

function gallery(project: Project) {
  const media = document.createElement('div');
  media.className = 'media';
  const items: HTMLElement[] = [];
  if (project.video) items.push(player(project, project.video));
  const pictures = project.image
    ? [{ src: project.image, alt: project.imageAlt ?? project.title }, ...(project.gallery ?? [])]
    : project.gallery ?? [];
  for (const picture of pictures) {
    const img = new Image();
    img.alt = picture.alt;
    img.loading = items.length ? 'lazy' : 'eager';
    img.decoding = 'async';
    img.src = picture.src;
    items.push(img);
  }
  const viewport = document.createElement('div');
  viewport.className = 'media-viewport';
  viewport.append(...items);
  media.append(viewport);
  if (items.length < 2) return media;

  let current = 0;
  const controls = document.createElement('div');
  controls.className = 'gallery-controls';
  controls.innerHTML = `
    <button class="icon-button" type="button" aria-label="Previous preview"><svg><use href="#left"/></svg></button>
    <span aria-live="polite"></span>
    <button class="icon-button" type="button" aria-label="Next preview"><svg><use href="#right"/></svg></button>`;
  function move(direction: number) {
    items[current].querySelector('video')?.pause();
    current = (current + direction + items.length) % items.length;
    items.forEach((item, i) => { item.hidden = i !== current; });
    const type = project.video && current === 0 ? 'Video' : 'Image';
    controls.querySelector('span')!.textContent = type + ' ' + (current + 1) + ' / ' + items.length;
  }
  const [prev, next] = controls.querySelectorAll('button');
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  move(0);
  media.append(controls);
  return media;
}

// Only the open project owns a gallery or video player.
export function renderDetail(container: HTMLElement, project: Project) {
  const title = document.createElement('h3');
  title.id = 'project-title';
  title.textContent = project.title;

  const stack = document.createElement('p');
  stack.className = 'stack';
  stack.textContent = project.stack.join(' · ');

  const description = document.createElement('p');
  description.textContent = project.description;

  const actions = document.createElement('div');
  actions.className = 'project-links';
  if (project.repo) actions.append(link(project.repoLabel ?? 'Source code', project.repo));
  if (project.video) actions.append(link('Open video', project.video));
  if (project.videoLink) actions.append(link('Google Drive', project.videoLink));

  container.replaceChildren(gallery(project), title, stack, description);
  if (actions.childElementCount) container.append(actions);
}
