# Animated portrait

Run `npm run dev` from the repository root and open [the homepage](http://localhost:5173/). The [silent tour](./tour.mp4) follows one route through the four scenes.

## Drawings and motion

The portrait in `art/home.webp` sets the drawing style. The [key poses](./cels/daniel.png), [turns](./cels/turns.png), [hands](./cels/hands.png) and [topic icons](./cels/topics.webp) were created with the built-in ImageGen tool. See the [art prompts](./cels/prompts.md). Each topic has a matching gesture. The idle portrait blinks, smiles and tilts its head.

`draw/film.js` samples the illustrated layers at 60 fps. The desk scene keeps the same portrait throughout the lean toward the laptop. The hand moves from the cuff in two short typing runs separated by a reading pause. Each moving layer carries its own crayon marks, and the paper tint is applied once during export. No per-frame noise or WebGL is needed.

## Playback

The browser picks a set of silent H.264 clips when the page opens. Viewports up to 500 CSS pixels wide and portraits up to 250 CSS pixels wide use the 500 × 530 clips in `mobile/`. Larger portraits use the 800 × 848 originals in `loops/`. Both sets are encoded at 60 fps and share the same WebP posters. Rotating the device keeps the current decoder and canvas intact.

The home loop runs for 6 seconds and the other loops run for 4.5 seconds. Turns take 44 frames to or from home and 76 frames between topics. Home and Contact exits include 12 extra frames so the player can match the current head tilt or envelope extension. Keep the timing of these poses in `draw/film.js` and `src/character.ts` in sync.

Two video elements alternate between playing and preparing the next clip. The spare element prepares the turn to Projects from Home, and from About on compact screens. Pointer entry or keyboard focus can request another turn. On phones the project covers wait until the gallery opens, and the two animated GIFs load only in project details.

On compact screens, `src/filmCache.ts` loads Home first. Once Home starts or autoplay is blocked, it caches the remaining clips for the lifetime of the page, starting with the Projects transition and typing loop. All 16 clips total about 2.2 MB. A tap can skip ahead in the queue or join an existing request. The current loop keeps playing until both the transition and destination are available. If a download fails, the player tries the original video URL. Data Saver skips this cache and all speculative video downloads.

The opening poster stays visible while the first video loads, even if the request takes more than five seconds. When autoplay is blocked on a compact screen, the two idle video elements can preload the turn to Projects and the typing loop before the first tap. Reduced motion keeps the still drawing.

On phones, opening Projects requests the portrait clips and the first project thumbnail together. The rest of the visible covers wait for those downloads and the first image decode, up to 2.5 seconds. Scrolling or filtering ends the wait immediately. The optional `mobileCover` field only affects the list. Project details use the full image.

The videos decode offscreen. A single canvas shows the last complete drawing until the next frame is ready. Turns normally play at 1.2× and loops play at normal speed. When leaving About mid-wave, the hand finishes its current arc at normal speed on compact screens or 1.5× on larger screens until it reaches the next upright pose. A quick second click updates the destination without clearing the visible frame. Reduced motion or blocked playback uses the matching still.

On compact screens the old loop stays active until the first frame of the next clip is drawn. If a cached turn produces no frame within 350 ms, the player reloads it from memory once at normal speed without seeking. After another 500 ms without a frame it skips the turn and starts the destination loop. These deadlines apply only to playback of already downloaded turns.

Both the canvas and the still use the same SVG filter to turn the paper in the source into transparency. On touch screens, the bubble keeps its drawn outlines without the large displacement filter or full-screen grain overlay. If WebKit stops delivering video frame callbacks for 90 ms, the player switches to the display clock and skips duplicate source frames.

## Playback check

With Playwright and Chromium available, run `node docs/crayon/verify.mjs` against `npm run preview` on port 4173. Pass a URL as the first argument to check a different server or the deployed site. The script delays the first mobile video to check startup recovery and request order. It tests the first tap with autoplay blocked and blocks further MP4 requests after mobile warm-up to verify cache reuse. It also simulates missing frame callbacks, plays every loop and transition with desktop clicks and mobile taps, checks video resolution and playback speed, and scans the captured frames for a missing character. It accepts `PLAYWRIGHT_PATH` and `CHROMIUM_PATH` for external installations.

## Optional offline rendering

The clips are included. To regenerate them use Node 24, Playwright with Chromium, and FFmpeg with libx264.

```sh
node docs/crayon/draw/bake.mjs
node docs/crayon/draw/mobile.mjs
node docs/crayon/draw/tour.mjs
```

Pass clip names such as `about work about-work` to `bake.mjs` for a partial render. If a scene's first pose changes, rebuild all incoming and outgoing clips as well. The renderer accepts `PLAYWRIGHT_PATH`, `CHROMIUM_PATH`, `FFMPEG` and `WORKERS` for external tooling. After any render, run `mobile.mjs` to regenerate the compact videos from the originals with FFmpeg. The tour uses `FFMPEG` and the rendered clips.
