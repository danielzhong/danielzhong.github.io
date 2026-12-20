# Crayon portrait preview

Run `npm run dev` from the repository root and open [the preview](http://localhost:5173/docs/crayon/) on the Vite server. The preview and homepage share the player in `src/character.ts`. The [silent tour](./tour.mp4) follows one route through the four scenes.

Compare [three prints](http://localhost:5173/docs/crayon/?work=prints) with [a single featured image](http://localhost:5173/docs/crayon/?work=feature). Select a picture to open its entry in Skills & Projects. The previews use projects with a `featuredLabel` and a cover image in `src/data/projects.ts`.

## Drawings and motion

The portrait in `art/home.webp` sets the drawing style. The [key poses](./cels/daniel.png), [turns](./cels/turns.png), [hands](./cels/hands.png) and [topic icons](./cels/topics.webp) were created with the built-in ImageGen tool. See the [art prompts](./cels/prompts.md). Each topic has a matching gesture. The idle portrait blinks, smiles and tilts its head.

`draw/film.js` samples the illustrated layers at 60 fps. The desk scene keeps the same portrait throughout the lean toward the laptop. The hand moves from the cuff in two short typing runs separated by a reading pause. Each moving layer carries its own crayon marks, and the paper tint is applied once during export. No per-frame noise or WebGL is needed.

## Playback

The browser plays silent 800 × 848 H.264 clips in `loops/`. Each scene has a WebP poster. The four loops run for 6 seconds at home and 4.5 seconds in each topic. Transitions use 36 frames to or from home and 58 frames between topics. Entering or leaving Skills & Projects adds eight frames to either timing. Each transition starts and ends on the matching loops' first drawings.

At home the second video slot prepares the desk entrance. Pointer entry or keyboard focus can change the queued transition. The first two project covers load during idle time. Data Saver skips these preloads. Other covers load as they approach the visible area of the project list. A click releases the current pose as the new film starts. During a turn the second slot prepares the latest requested destination. Reduced motion and blocked playback use stills.

## Playback check

With Playwright and Chromium available, run `node docs/crayon/verify.mjs` against `npm run preview` on port 4173. Pass a URL as the first argument to check a different server or the deployed site. The script checks visible playback of all four loops and twelve transitions with desktop clicks and mobile taps. It accepts `PLAYWRIGHT_PATH` and `CHROMIUM_PATH` for external installations.

## Optional offline rendering

The clips are included. To regenerate them use Node 24, Playwright with Chromium, and FFmpeg with libx264.

```sh
node docs/crayon/draw/bake.mjs
node docs/crayon/draw/tour.mjs
```

Pass clip names such as `about work about-work` to `bake.mjs` for a partial render. If a scene's first pose changes, rebuild all incoming and outgoing clips as well. The renderer accepts `PLAYWRIGHT_PATH`, `CHROMIUM_PATH`, `FFMPEG` and `WORKERS` for external tooling. The tour uses `FFMPEG` and the rendered clips.
