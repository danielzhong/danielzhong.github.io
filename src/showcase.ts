import { projects, type Project } from './data/projects';
import { mountSkills } from './skills';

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
    img.loading = 'lazy';
    img.decoding = 'async';
    img.dataset.cover = picture.src;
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
    <button type="button" aria-label="Previous preview"><svg><use href="#left"/></svg></button>
    <span aria-live="polite"></span>
    <button type="button" aria-label="Next preview"><svg><use href="#right"/></svg></button>`;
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

function projectCard(project: Project) {
  const card = document.createElement('article');
  card.className = 'project';
  const category = document.createElement('span');
  category.className = 'category';
  category.textContent = project.category;
  const heading = document.createElement('h4');
  heading.textContent = project.title;
  const description = document.createElement('p');
  description.textContent = project.description;
  const stack = document.createElement('span');
  stack.className = 'stack';
  stack.textContent = project.stack.join('  ·  ');
  const actions = document.createElement('div');
  actions.className = 'project-links';
  if (project.links) {
    for (const { label, href } of project.links) actions.append(link(label, href));
  } else if (project.repo) {
    actions.append(link('Source code', project.repo));
  }
  if (project.video) actions.append(link('Open video', project.video));
  if (project.videoLink) actions.append(link('Google Drive', project.videoLink));
  if (project.image || project.gallery?.length || project.video) card.append(gallery(project));
  card.append(category, heading, description, stack);
  if (actions.childElementCount) card.append(actions);
  return card;
}

export function mountProjects(scroller: HTMLElement, warmCovers: number) {
  const list = document.querySelector<HTMLElement>('#project-list')!;
  const count = document.querySelector<HTMLElement>('#project-count')!;
  const cards = projects.map(projectCard);
  list.append(...cards);
  // Native lazy loading reaches far past this small scrollport. Don't
  // decode offscreen GIFs and hidden slides during the character's turn.
  function loadCover(image: HTMLImageElement) {
    image.src = image.dataset.cover!;
    delete image.dataset.cover;
  }
  const covers = 'IntersectionObserver' in window && new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      loadCover(target as HTMLImageElement);
    }
  }, { root: scroller, rootMargin: '80px 0px' });
  for (const image of list.querySelectorAll<HTMLImageElement>('img[data-cover]')) {
    if (warmCovers && !image.hidden) {
      warmCovers--;
      image.loading = 'eager';
      loadCover(image);
      void image.decode().catch(() => {});
    } else if (covers) covers.observe(image);
    else loadCover(image);
  }
  const videos = list.querySelectorAll('video');
  function pause(except?: HTMLVideoElement) {
    for (const video of videos) if (video !== except && !video.paused) video.pause();
  }
  for (const video of videos) video.addEventListener('play', () => pause(video));

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) entry.target.classList.add('revealed');
        else {
          entry.target.classList.remove('revealed');
          entry.target.querySelector('video')?.pause();
        }
      }
    }, { root: scroller, threshold: 0 });
    for (const card of cards) observer.observe(card);
  }

  count.textContent = String(cards.length);
  return { pause, skills: mountSkills(scroller, cards) };
}
