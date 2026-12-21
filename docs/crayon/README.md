# Animated portrait

Run `npm run dev` from the repository root and open [the homepage](http://localhost:5173/). The [silent tour](./tour.mp4) follows one route through the four scenes.

## Drawings and motion

The portrait in `art/home.webp` sets the drawing style. The [key poses](./cels/daniel.png), [turns](./cels/turns.png), [hands](./cels/hands.png) and [topic icons](./cels/topics.webp) were created with the built-in ImageGen tool. See the [art prompts](./cels/prompts.md). Each topic has a matching gesture. The idle portrait blinks, smiles and tilts its head.

`draw/film.js` samples the illustrated layers at 60 fps. The desk scene keeps the same portrait throughout the lean toward the laptop. The hand moves from the cuff in two short typing runs separated by a reading pause. Each moving layer carries its own crayon marks, and the paper tint is applied once during export. No per-frame noise or WebGL is needed.

## Playback

The browser plays silent 800 × 848 H.264 clips in `loops/`. Each scene has a WebP poster. The four loops run for 6 seconds at home and 4.5 seconds in each topic. Turns take 44 frames to or from home and 76 frames between topics. Home and Contact exits include 12 extra frames so the player can match the current head tilt or envelope extension. Keep the timing of these poses in `draw/film.js` and `src/character.ts` in sync.

On a device without hover, three paused videos prepare the possible turns from the current scene. The same slots are reused after each switch. On desktops and connections reporting 3G or slower, one spare slot prepares the desk entrance at home. Pointer entry or keyboard focus can change the queued transition. The first two project covers load during idle time. Data Saver skips these preloads. Other covers load as they approach the visible area of the project list.

The videos decode offscreen. A single canvas shows the last complete drawing until the next frame is ready. Turns play at 1.2× and loops play at normal speed. When leaving About mid-wave, the hand finishes its current arc at 1.5× until it reaches the next upright pose. A quick second click updates the destination without clearing the visible frame. Reduced motion or blocked playback uses the matching still.

Both the canvas and the still use the same SVG filter to turn the paper in the source into transparency. The page supplies the only visible paper texture. The mobile playback check hides that texture and tests the alpha channel of both versions of the waving portrait.

## Playback check

With Playwright and Chromium available, run `node docs/crayon/verify.mjs` against `npm run preview` on port 4173. Pass a URL as the first argument to check a different server or the deployed site. The script checks the tab title, plays every loop and transition with desktop clicks and mobile taps, checks playback speed and a consistent mobile portrait size, and scans the captured frames for a missing character. It accepts `PLAYWRIGHT_PATH` and `CHROMIUM_PATH` for external installations.

## Optional offline rendering

The clips are included. To regenerate them use Node 24, Playwright with Chromium, and FFmpeg with libx264.

```sh
node docs/crayon/draw/bake.mjs
node docs/crayon/draw/tour.mjs
```

Pass clip names such as `about work about-work` to `bake.mjs` for a partial render. If a scene's first pose changes, rebuild all incoming and outgoing clips as well. The renderer accepts `PLAYWRIGHT_PATH`, `CHROMIUM_PATH`, `FFMPEG` and `WORKERS` for external tooling. The tour uses `FFMPEG` and the rendered clips.
