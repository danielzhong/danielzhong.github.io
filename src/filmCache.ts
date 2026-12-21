// Keep the small MP4 files in memory for this page's lifetime, not in 16
// video elements. The browser releases the object URLs with the document.
const topics = ['home', 'work', 'about', 'contact'];
const order = [
  ...topics.slice(1).flatMap(to => ['home-' + to, to]),
  'home',
  ...topics.slice(1).flatMap(from => topics.filter(to => to !== from).map(to => from + '-' + to)),
];

export function mobileFilm(name: string) {
  return new URL(`../docs/crayon/mobile/${name}.mp4`, import.meta.url).href;
}

export function createFilmCache() {
  const sources = new Map<string, string>();
  const requests = new Map<string, Promise<void>>();
  let warming = false;

  async function download(name: string, background: boolean) {
    const url = mobileFilm(name);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        priority: background ? 'low' : 'high',
      });
      if (response.status !== 200) throw new Error('Incomplete film');
      const blob = await response.blob();
      if (!blob.size || blob.type !== 'video/mp4') throw new Error('Invalid film');
      sources.set(name, URL.createObjectURL(blob));
    } catch {
      // A failed background fetch must not prevent native playback.
      sources.set(name, url);
    } finally {
      clearTimeout(timeout);
      requests.delete(name);
    }
  }

  function load(name: string, background = false) {
    if (sources.has(name)) return;
    if (!requests.has(name)) requests.set(name, download(name, background));
    return requests.get(name);
  }

  // One speculative request at a time. A tap joins an existing download
  // or requests the selected films immediately, ahead of the queue.
  async function warm(allowed: () => boolean) {
    if (warming || sources.size === order.length) return;
    warming = true;
    try {
      for (const name of order) {
        if (!allowed()) break;
        await load(name, true);
      }
    } finally {
      warming = false;
    }
  }

  return { load, warm, source: (name: string) => sources.get(name) };
}
