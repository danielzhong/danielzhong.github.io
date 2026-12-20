// Run against the built root or a live deployment. A playing idle video alone
// doesn't prove that a topic switch actually changes the character.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

// Visit each directed transition once, including all three return paths.
const route = 'home about work contact home work about contact work home contact about home'.split(' ');

async function verify(viewport, touch) {
  const page = await browser.newPage({ viewport, isMobile: touch, hasTouch: touch, reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });

  async function playing(name, loop) {
    await page.waitForFunction(({ name, loop }) => {
      const video = document.querySelector('.scene.ready video.live');
      if (!video || video.loop !== loop || video.paused || !video.muted || !video.playsInline) return false;
      const file = new URL(video.currentSrc).pathname.split('/').pop();
      const clip = file.replace(/(-[A-Za-z0-9_-]{8})?\.mp4$/, '');
      return clip === name && video.currentTime > .1 && video.videoWidth === 800 &&
        video.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    }, { name, loop }, { timeout: 15000 }).catch(error => {
      throw new Error('Expected visible playback of ' + name + ' at ' + viewport.width + 'px', { cause: error });
    });
  }

  await playing('home', true);
  for (let i = 1; i < route.length; i++) {
    const view = route[i];
    const choice = page.locator(view === 'home' ? '#dismiss' : '[data-topic=' + view + ']');
    if (touch) await choice.tap();
    else await choice.click();
    await playing(route[i - 1] + '-' + view, false);
    await playing(view, true);
    assert.equal(await page.locator('.studio').getAttribute('data-view'), view);
    if (view === 'work') await page.locator('.scene.coding .thought span').waitFor();
  }
  assert.deepEqual(errors, []);
  console.log(viewport.width + 'px passed all 4 loops and 12 transitions');
  await page.close();
}

try {
  await verify({ width: 1440, height: 855 }, false);
  await verify({ width: 390, height: 844 }, true);
} finally {
  await browser.close();
}
