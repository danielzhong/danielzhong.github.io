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

See the [animation notes](docs/crayon/README.md) for the source drawings and playback check.

## Content and assets

- Edit the introduction and contact links in `index.html`. The portrait photograph is `public/assets/daniel.jpg`.
- Project descriptions, galleries and optional original video links live in `src/data/projects.ts`. For each local video, put an MP4 (H.264/AAC), a WebM (VP9/Opus) and a WebP poster under the same basename in `public/assets/game_project/`. Set the project's `video` field to the MP4 URL. Videos load on demand.
- The [portrait player](src/character.ts) uses four silent loops and twelve transitions from `docs/crayon/loops/`. Reduced motion or blocked playback shows the matching drawing for each topic.
- The dialogue and skill groups live in `index.html`. A skill becomes a filter when it matches a project's `stack` entry exactly. `src/skills.ts` handles filtering, `src/shared.css` sets the type and layout, and `src/folio.css` styles the projects.
- The résumé preview is a raster copy of the single-page PDF so mobile visitors can view it without a PDF plug-in. After replacing `public/assets/resume.pdf`, regenerate it with `pdftocairo -singlefile -scale-to 2200 -png public/assets/resume.pdf public/assets/resume`.

## Publishing

The workflow in `.github/workflows/deploy.yml` builds `dist/` and deploys it to GitHub Pages on pushes to `main`. Set the repository's Pages source to **GitHub Actions** once before the first deployment. The current site is a user site, so the Vite base path remains `/`.
