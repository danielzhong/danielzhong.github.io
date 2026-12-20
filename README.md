# Daniel Zhong — Interactive Graphics Portfolio

A single-screen portfolio built with Vite and TypeScript. Daniel’s hand-drawn character waves for About, types for Skills & Projects and offers an envelope for Contact & Resume. Projects scroll inside the reply while the prompts stay in view.

[Home](docs/previews/chat-home.jpg) · [Skills & Projects on desktop](docs/previews/skills-desktop.jpg) · [Mobile](docs/previews/skills-mobile.jpg) · [C++ projects](docs/previews/skills-cpp.jpg)

## Local development

```sh
npm ci
npm run dev
```

Create a production build with `npm run build` and preview it with `npm run preview`.

Open [Skills & Projects](http://localhost:5173/?topic=work). The skills appear above the project list on all screens. Select an underlined skill to see matching work, then choose **Show all** or select the same skill again to reset.

The dev server also hosts [three art directions](http://localhost:5173/docs/looks/), the [original animated graphite portrait](http://localhost:5173/?portrait=graphite) and the [saved 3D-style portrait](http://localhost:5173/?portrait=a).

The [portrait preview](http://localhost:5173/docs/crayon/) shares the homepage markup, player and navigation. See the [animation notes](docs/crayon/README.md) for the source drawings and playback check.

## Content and assets

- Edit the introduction and contact links in `index.html`. The portrait photograph is `public/assets/daniel.jpg`.
- Project descriptions, galleries and optional original video links live in `src/data/projects.ts`. For each local video, put an MP4 (H.264/AAC), a WebM (VP9/Opus) and a WebP poster under the same basename in `public/assets/game_project/`. Set the project's `video` field to the MP4 URL. Videos load on demand.
- The [portrait player](src/character.ts) uses four silent loops and twelve transitions from `docs/crayon/loops/`. Reduced motion or blocked playback shows the matching drawing for each topic.
- The dialogue and skill groups live in `index.html`. A skill becomes a filter when it matches a project's `stack` entry exactly. `src/skills.ts` handles filtering, `src/shared.css` sets the type and layout, and `src/folio.css` styles the projects.
- The résumé preview is a raster copy of the single-page PDF so mobile visitors can view it without a PDF plug-in. After replacing `public/assets/resume.pdf`, regenerate it with `pdftocairo -singlefile -scale-to 2200 -png public/assets/resume.pdf public/assets/resume`.
- The previous Jekyll site is preserved on the local `legacy` Git branch.

## Publishing

The workflow in `.github/workflows/deploy.yml` builds `dist/` and deploys it to GitHub Pages on pushes to `main`. Set the repository's Pages source to **GitHub Actions** once before the first deployment. The current site is a user site, so the Vite base path remains `/`.

## Archived studio background

The built-in image generation tool produced the background, exported to `public/assets/studio.webp`. The character and interface are rendered separately.

<details>
<summary>Generation prompt</summary>

Wide 16:9 2048x1152 environment plate for an interactive animated portrait, absolutely no people or text. A cinematic, beautifully crafted stylized 3D animated feature film still of a cozy computer graphics artist's studio at twilight, framed from the seated artist's eye level, looking toward the back wall across a small room. The center third is simple and spacious, a matte deep petrol teal wall softly illuminated from both sides, low detail there, behind the future portrait. On the left third a large rounded arch loft window with fine rain droplets, cobalt blue dusk sky and distant city towers with glimmering soft amber and turquoise lights out of focus. Broad leaves of a deep green potted plant at the left edge, a couple of books by the sill. On the right third a walnut work desk, one widescreen monitor turned slightly toward center, showing only a beautiful abstract glowing orange flowing wireframe torus knot on black, no UI. A small glowing retro mushroom desk lamp, a floating wood shelf above it with trailing pothos vines, a few simple books and geometric objects. Gentle pools of orange light and rich dark teal shadows, honey amber wood, tactile semi-realistic PBR textures, global illumination, gorgeous volumetric glow. Natural shallow depth of field with soft bokeh as the focus will be the foreground character added separately, slightly blurred but a vividly designed space, balanced and uncluttered, beautiful rounded shapes, no daytime light. The bottom quarter is quite dark. No person, no character, no faces, no chair, no text, no letters, no labels, no watermark, no interface, no borders. Full bleed landscape background image only.

</details>
