// Offline only. Run with Node 24, Playwright Chromium and FFmpeg (libx264).
// node docs/crayon/draw/bake.mjs [home about home-about ...]
// Optional environment: PLAYWRIGHT_PATH, CHROMIUM_PATH, FFMPEG, WORKERS.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fps } from './film.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = join(import.meta.dirname, '..');
const output = join(root, 'loops');
const workers = Number(process.env.WORKERS ?? 3);
if (!Number.isSafeInteger(workers) || workers < 1) throw Error('WORKERS must be a positive integer');

// Intercept all module and artwork requests locally. No Vite server is needed.
async function setup(page) {
  await page.route('**/*', route => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/draw/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
    if (!/^\/(draw|cels)\/[\w-]+\.(m?js|webp|png)$/.test(pathname)) return route.abort();
    return route.fulfill({ path: join(root, pathname) });
  });
  await page.goto('https://crayon.test/draw/');
  return page.evaluate(async () => {
    const { makeFilm, durations } = await import('./film.js');
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 1060;
    const draw = await makeFilm(canvas);
    window.frame = ([name, i]) => {
      draw(name, i);
      return {
        png: canvas.toDataURL().split(',')[1],
        poster: !i && !name.includes('-') && canvas.toDataURL('image/webp', .96).split(',')[1],
      };
    };
    return durations;
  });
}

async function bake(page, name, count, staging) {
  async function* frames() {
    for (let i = 0; i < count; i++) {
      const { png, poster } = await page.evaluate(args => window.frame(args), [name, i]);
      if (poster) await writeFile(join(staging, name + '.webp'), Buffer.from(poster, 'base64'));
      yield Buffer.from(png, 'base64');
    }
  }

  const encoder = spawn(process.env.FFMPEG || 'ffmpeg', [
    '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-threads', '1',
    '-c:v', 'png', '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-threads', '3',
    '-vf', 'scale=800:848:flags=lanczos', '-preset', 'fast', '-crf', '19',
    '-tune', 'fastdecode', '-bf', '0', '-refs', '2', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', join(staging, name + '.mp4'),
  ], { stdio: ['pipe', 'ignore', 'inherit'] });
  try {
    const [[code]] = await Promise.all([once(encoder, 'close'), pipeline(frames(), encoder.stdin)]);
    if (code !== 0) throw Error('FFmpeg failed encoding ' + name);
  } catch (error) {
    encoder.kill();
    throw error;
  }
  // Publish only complete files, even if a render is interrupted.
  for (const ext of name.includes('-') ? ['.mp4'] : ['.mp4', '.webp']) {
    await rename(join(staging, name + ext), join(output, name + ext));
  }
  console.log(name, count, 'frames');
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const staging = await mkdtemp(join(output, '.bake-'));
try {
  const first = await browser.newPage();
  const durations = await setup(first);
  const requested = [...new Set(process.argv.slice(2))];
  const queue = requested.length ? requested : Object.keys(durations);
  for (const name of queue) {
    if (!/^[\w-]+$/.test(name) || !Number.isSafeInteger(durations[name]) || durations[name] < 1)
      throw Error('Unknown clip or invalid frame count for ' + name);
  }
  queue.sort((a, b) => durations[b] - durations[a]);
  await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, async (_, worker) => {
    const page = worker ? await browser.newPage() : first;
    if (worker) await setup(page);
    while (queue.length) {
      const name = queue.shift();
      await bake(page, name, durations[name], staging);
    }
  }));
} finally {
  await browser.close();
  await rm(staging, { recursive: true, force: true });
}
