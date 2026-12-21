# Animated portrait

Run `npm run dev` from the repository root and open [the homepage](http://localhost:5173/). The [silent tour](./tour.mp4) follows one route through the four scenes.

## Drawings and motion

The portrait in `art/home.webp` sets the drawing style. The [key poses](./cels/daniel.png), [turns](./cels/turns.png), [hands](./cels/hands.png) and [topic icons](./cels/topics.webp) were created with the built-in ImageGen tool. See the [art prompts](./cels/prompts.md). Each topic has a matching gesture. The idle portrait blinks, smiles and tilts its head.

`draw/film.js` samples the illustrated layers at 60 fps. The desk scene keeps the same portrait throughout the lean toward the laptop. The hand moves from the cuff in two short typing runs separated by a reading pause. Each moving layer carries its own crayon marks, and the paper tint is applied once during export. No per-frame noise or WebGL is needed.

## Playback

The browser picks a set of silent H.264 clips when the page opens. Portraits up to 250 CSS pixels wide use the 500 × 530 clips in `mobile/`. Larger portraits use the 800 × 848 originals in `loops/`. Both sets play at 60 fps and share the same WebP posters. Rotating the device keeps the current decoder and canvas intact.

The home loop runs for 6 seconds and the other loops run for 4.5 seconds. Turns take 44 frames to or from home and 76 frames between topics. Home and Contact exits include 12 extra frames so the player can match the current head tilt or envelope extension. Keep the timing of these poses in `draw/film.js` and `src/character.ts` in sync.

The active loop buffers before any speculative turns load. Touch devices can prepare three possible turns, and devices with hover or a slow connection prepare one at home. Pointer entry or keyboard focus can request a turn earlier. On phones the project covers wait until the gallery opens. Data Saver skips speculative downloads.

The opening poster stays visible while the first video loads, even if the request takes more than five seconds. If autoplay is blocked, the next tap, click, or key press retries playback. Reduced motion keeps the still drawing.

The videos decode offscreen. A single canvas shows the last complete drawing until the next frame is ready. Turns play at 1.2× and loops play at normal speed. When leaving About mid-wave, the hand finishes its current arc at 1.5× until it reaches the next upright pose. A quick second click updates the destination without clearing the visible frame. Reduced motion or blocked playback uses the matching still.

Both the canvas and the still use the same SVG filter to turn the paper in the source into transparency. The page supplies the only visible paper texture. The mobile playback check hides that texture and tests the alpha channel of both versions of the waving portrait.

## Playback check

With Playwright and Chromium available, run `node docs/crayon/verify.mjs` against `npm run preview` on port 4173. Pass a URL as the first argument to check a different server or the deployed site. The script delays the first mobile video to check startup recovery and request order. It also plays every loop and transition with desktop clicks and mobile taps, checks video resolution and playback speed, and scans the captured frames for a missing character. It accepts `PLAYWRIGHT_PATH` and `CHROMIUM_PATH` for external installations.

## Optional offline rendering

The clips are included. To regenerate them use Node 24, Playwright with Chromium, and FFmpeg with libx264.

```sh
node docs/crayon/draw/bake.mjs
node docs/crayon/draw/mobile.mjs
node docs/crayon/draw/tour.mjs
```

Pass clip names such as `about work about-work` to `bake.mjs` for a partial render. If a scene's first pose changes, rebuild all incoming and outgoing clips as well. The renderer accepts `PLAYWRIGHT_PATH`, `CHROMIUM_PATH`, `FFMPEG` and `WORKERS` for external tooling. After any render, run `mobile.mjs` to regenerate the compact videos from the originals with FFmpeg. The tour uses `FFMPEG` and the rendered clips.
