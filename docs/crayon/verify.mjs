// Run against the built root or a live deployment. A playing idle video alone
// doesn't prove that a topic switch actually changes the character.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

// Visit each directed transition once, including all three return paths.
const route = 'home about work contact home work about contact work home contact about home'.split(' ');

// Hold the first response beyond the old five-second cutoff. Neither project
// covers nor speculative transitions should compete with the initial loop.
async function verifyColdStart() {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  const early = [];
  await page.route('**/*.mp4', async route => {
    await new Promise(resolve => setTimeout(resolve, 5500));
    await route.continue();
  }, { times: 1 });
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/projects/') || /home-(about|work|contact)/.test(path)) early.push(path);
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5100);
  assert.deepEqual(early, [], 'Other media loaded ahead of the portrait');
  await page.waitForFunction(() => {
    const film = document.querySelector('.scene.ready video.live');
    return film?.loop && film.currentTime > .2 && !film.paused;
  }, undefined, { timeout: 10000 });
  console.log('Mobile cold start recovered after a delayed first response');
  await page.close();
}

// Projects must work as the first gesture, without a tap to unlock Home.
async function verifyFirstTap() {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!navigator.userActivation.hasBeenActive) {
        return Promise.reject(new DOMException('Autoplay blocked', 'NotAllowedError'));
      }
      return play.call(this);
    };
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const [turn, loop] = document.querySelectorAll('.scene video');
    return turn.dataset.clip === 'home-work' && loop.dataset.clip === 'work' &&
      turn.paused && loop.paused && turn.readyState >= 2 && loop.readyState >= 2;
  }, undefined, { timeout: 8000 });
  await page.locator('[data-topic=work]').tap();
  await page.waitForFunction(() => {
    const video = document.querySelector('.scene.ready.coding video.live');
    return video?.loop && video.currentTime > .3 && !video.paused;
  }, undefined, { timeout: 6000 });
  console.log('Projects played on the first tap after reload with autoplay blocked');
  await page.close();
}

// A tall phone exposes a second cover. Even there it should wait for the
// first thumbnail and the animation, unless the visitor scrolls or filters.
async function verifyProjectPriority() {
  const page = await browser.newPage({
    viewport: { width: 390, height: 1080 }, isMobile: true, hasTouch: true,
  });
  const covers = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/projects/')) covers.push(path);
  });
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  await page.route('**/home-work-*.mp4', async route => {
    await hold;
    await route.continue();
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.deepEqual(covers, []);
  await page.locator('[data-topic=work]').tap();
  await page.waitForFunction(() => document.querySelector('.project img')?.naturalWidth > 0);
  await page.waitForTimeout(300);
  assert.deepEqual(covers, ['/assets/projects/forward-mobile.webp']);
  release();
  await page.waitForFunction(() => document.querySelectorAll('.project img')[1]?.naturalWidth > 0);
  await page.locator('.scene.ready.coding').waitFor({ timeout: 6000 });
  console.log('Mobile prioritized the portrait and first project cover');
  await page.close();
}

// A cached video can still stall at play(). Reproduce both a one-off
// failure and a stuck transition while the typing loop remains playable.
async function verifyStalledTurn(stalls) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  await page.addInitScript(limit => {
    const play = HTMLMediaElement.prototype.play;
    window.attempts = 0;
    HTMLMediaElement.prototype.play = function () {
      if (this.dataset.clip === 'home-work' && ++window.attempts <= limit) {
        return new Promise(() => {});
      }
      return play.call(this);
    };
  }, stalls);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => performance.getEntriesByType('resource')
    .filter(entry => entry.name.startsWith('http') && entry.name.endsWith('.mp4')).length >= 16);
  await page.route(/^https?:.*\.mp4$/, request => request.abort());
  await page.locator('[data-topic=work]').tap();
  if (stalls === 1) {
    await page.locator('.scene.ready video.live[data-clip="home-work"]').waitFor({ timeout: 1500 });
  }
  await page.waitForFunction(() => {
    const video = document.querySelector('.scene.coding.ready video.live');
    return video?.dataset.clip === 'work' && video.currentTime > .1 && !video.paused;
  }, undefined, { timeout: 2200 });
  assert.equal(await page.evaluate(() => window.attempts), 2);
  console.log('Mobile reached the typing loop after ' + stalls + ' stalled play attempt(s)');
  await page.close();
}

// A WebKit decoder can advance currentTime without notifying an invisible
// video's frame callbacks. Check canvas draws, not just the media clock.
async function verifyFrameFallback() {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  await page.addInitScript(() => {
    HTMLVideoElement.prototype.requestVideoFrameCallback = () => 0;
    HTMLVideoElement.prototype.cancelVideoFrameCallback = () => {};
    const original = CanvasRenderingContext2D.prototype.drawImage;
    window.draws = 0;
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      if (source instanceof HTMLVideoElement) window.draws++;
      return original.call(this, source, ...args);
    };
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.draws >= 10, undefined, { timeout: 5000 });
  assert.equal(await page.locator('.scene video').count(), 2);
  await page.locator('[data-topic=work]').tap();
  await page.locator('.scene.coding').waitFor({ timeout: 5000 });
  const before = await page.evaluate(() => window.draws);
  await page.waitForFunction(n => window.draws >= n + 10, before, { timeout: 3000 });
  assert.equal(await page.locator('.project img:is([src$=".gif"],[data-src$=".gif"])').count(), 0);
  console.log('Mobile portrait kept drawing across a turn without video frame callbacks');
  await page.close();
}

// An opaque rectangle can match the paper in one browser but not on another
// display. Remove the page background and check the composited PNG's alpha.
async function verifyInk(page, playing) {
  await page.locator('[data-topic=about]').tap();
  await playing('about', true);
  await page.addStyleTag({ content: `
    :root, .studio[data-pencil] { background: transparent; }
    .studio[data-pencil]::before { display: none; }
  ` });
  for (const layer of ['canvas', 'img']) {
    if (layer === 'img') {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.locator('.scene img:visible').evaluate(image => image.decode());
    }
    const portrait = page.locator('.scene ' + layer);
    const png = await portrait.screenshot({ omitBackground: true });
    const { paper, ink } = await page.evaluate(async data => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      const ctx = new OffscreenCanvas(64, 64).getContext('2d');
      ctx.drawImage(image, 0, 0, 64, 64);
      const alpha = ctx.getImageData(0, 0, 64, 64).data.filter((_, i) => i % 4 === 3);
      const corners = alpha.filter((_, i) => i < 8 * 64 && (i % 64 < 8 || i % 64 >= 56));
      return { paper: Math.max(...corners), ink: alpha.some(a => a > 180) };
    }, png.toString('base64'));
    assert.equal(paper, 0, layer + ' still has a paper background');
    assert.ok(ink, layer + ' lost the crayon strokes');
  }
}

// The decoder can be playing even when the visible surface is blank.
// Sample the rendered page, excluding the dialogue and all its text.
async function recordPortrait(page, touch) {
  const session = await page.context().newCDPSession(page);
  const frames = [];
  session.on('Page.screencastFrame', ({ data, sessionId }) => {
    frames.push(data);
    void session.send('Page.screencastFrameAck', { sessionId });
  });
  await session.send('Page.startScreencast', {
    format: 'jpeg', quality: 80, maxWidth: 240, maxHeight: 240, everyNthFrame: 1,
  });
  return async () => {
    await session.send('Page.stopScreencast');
    assert(frames.length >= route.length, 'Too few frames captured');
    const blank = await page.evaluate(async ({ frames, touch }) => {
      const canvas = new OffscreenCanvas(64, 64);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const missing = [];
      for (const [index, data] of frames.entries()) {
        const image = new Image();
        image.src = 'data:image/jpeg;base64,' + data;
        await image.decode();
        const x = touch ? 0 : image.width * .6;
        const height = touch ? image.height * .31 : image.height;
        ctx.drawImage(image, x, 0, image.width - x, height, 0, 0, 64, 64);
        const pixels = ctx.getImageData(0, 0, 64, 64).data;
        let ink = 0;
        for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 110) ink++;
        if (ink < 40) missing.push(index);
      }
      return missing;
    }, { frames, touch });
    assert.deepEqual(blank, [], 'Character disappeared in the recorded frames');
    return frames.length;
  };
}

async function verify(viewport, touch) {
  const page = await browser.newPage({ viewport, isMobile: touch, hasTouch: touch, reducedMotion: 'no-preference' });
  const errors = [];
  const films = [];
  page.on('request', request => {
    if (/^https?:.*\.mp4$/.test(request.url())) films.push(request.url());
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.title(), 'Daniel Zhong');
  const portrait = page.locator('.scene');
  const initialSize = touch ? await portrait.boundingBox() : null;

  async function playing(name, loop) {
    await page.waitForFunction(({ name, loop, width }) => {
      const video = document.querySelector('.scene.ready video.live');
      const surface = document.querySelector('.scene canvas');
      if (!video || video.loop !== loop || video.paused || !video.muted || !video.playsInline) return false;
      const source = new URL(video.currentSrc);
      const file = source.pathname.split('/').pop();
      const clip = source.protocol === 'blob:' ? video.dataset.clip : file.replace(/(-[A-Za-z0-9_-]{8})?\.mp4$/, '');
      if ((source.protocol === 'blob:') !== (width === 500)) return false;
      return clip === name && video.currentTime > .1 && video.videoWidth === width && surface.width === width &&
        surface?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        getComputedStyle(video).opacity === '0';
    }, { name, loop, width: touch ? 500 : 800 }, { timeout: 15000 }).catch(error => {
      throw new Error('Expected visible playback of ' + name + ' at ' + viewport.width + 'px', { cause: error });
    });
    const speed = await page.locator('.scene video.live').evaluate(video => video.playbackRate);
    assert.ok(loop ? speed === 1 : speed > 1, 'Unexpected playback speed for ' + name);
    if (initialSize) {
      const size = await portrait.boundingBox();
      assert.ok(size && Math.abs(size.width - initialSize.width) < 1 &&
        Math.abs(size.height - initialSize.height) < 1, 'Mobile portrait resized during ' + name);
    }
  }

  await playing('home', true);
  if (touch) {
    // Block the network after warm-up. The entire tour must now play
    // from the two decoder slots without requesting another MP4.
    await page.waitForFunction(() => performance.getEntriesByType('resource')
      .filter(entry => entry.name.startsWith('http') && entry.name.endsWith('.mp4')).length >= 16,
      undefined, { timeout: 30000 });
    assert.equal(new Set(films).size, 16);
    await page.route(/^https?:.*\.mp4$/, request => request.abort());
  }
  const checkFrames = await recordPortrait(page, touch);
  const wrapped = new Set();
  for (let i = 1; i < route.length; i++) {
    const view = route[i];
    const choice = page.locator(view === 'home' ? '#dismiss' : '[data-topic=' + view + ']');
    if (touch) await choice.tap();
    else await choice.click();
    await playing(route[i - 1] + '-' + view, false);
    await playing(view, true);
    assert.equal(await page.locator('.studio').getAttribute('data-view'), view);
    if (view === 'work') await page.locator('.scene.coding .thought span').waitFor();
    if ((view === 'about' || view === 'contact') && !wrapped.has(view)) {
      // Include a real loop boundary, then interrupt the widest point of
      // the wave or the fully extended envelope rather than a resting pose.
      const video = page.locator('.scene video.live');
      await video.evaluate(async (element, time) => {
        const start = performance.now();
        let last = element.currentTime;
        let wrapped = false;
        while (performance.now() - start < 12000) {
          await new Promise(requestAnimationFrame);
          const now = element.currentTime;
          if (now < last - 1) wrapped = true;
          if (wrapped && now >= time) return;
          last = now;
        }
        throw Error('Gesture did not loop');
      }, view === 'about' ? .53 : 1.2);
      wrapped.add(view);
    }
  }
  const count = await checkFrames();
  if (touch) {
    await verifyInk(page, playing);
    assert.equal(films.length, 16, 'A cached animation was downloaded again');
  }
  assert.deepEqual(errors, []);
  console.log(viewport.width + 'px passed all 4 loops and 12 transitions across ' + count + ' frames');
  await page.close();
}

try {
  await verifyColdStart();
  await verifyFirstTap();
  await verifyProjectPriority();
  await verifyStalledTurn(1);
  await verifyStalledTurn(2);
  await verifyFrameFallback();
  await verify({ width: 1440, height: 855 }, false);
  await verify({ width: 390, height: 844 }, true);
} finally {
  await browser.close();
}
