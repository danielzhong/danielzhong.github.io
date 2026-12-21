# Daniel Zhong · Graphics Software Engineer

[Portfolio](https://danielzhong.github.io/) · [Projects](https://danielzhong.github.io/?topic=work) · [Résumé](https://danielzhong.github.io/assets/resume.pdf) · [LinkedIn](https://www.linkedin.com/in/danielzhong-/) · [Email](mailto:danielzhong2000@gmail.com)

I'm Daniel, a graphics software engineer focused on real-time rendering, GPU programming, and performance optimization. I studied Computer Graphics and Game Technology at the University of Pennsylvania. I'm based in the U.S. and have unrestricted work authorization.

This is my personal portfolio. I build renderers, simulations, and games, and I enjoy figuring out where a frame spends its time. The projects below explore how to draw more detail, simulate motion, and improve image quality within a frame budget.

## Selected work

| Project | What I built | Skills |
| --- | --- | --- |
| [GPU Path Tracer](https://github.com/danielzhong/CUDA-GPU-Accelerated-Path-Tracer) | A path tracer with BSDF sampling, stream compaction, depth of field, and an à-trous denoiser. | CUDA, C++, GLSL |
| [Grass Simulation](https://github.com/danielzhong/Vulkan-Grass-Rendering) | A GPU simulation and renderer for fields of moving grass. | Vulkan, C++ |
| [Anime4K](https://github.com/danielzhong/Anime4K-WebGPU) | A browser experiment in real-time upscaling for animation. | WebGPU, TypeScript |
| [Physically Based Rendering](https://github.com/danielzhong/OpenGL-PBR-Rendering) | A real-time renderer with Cook–Torrance shading, screen-space reflections, and subsurface scattering. | OpenGL, C++ |
| [Ragdoll Rampage](https://github.com/danielzhong/RagdollRampage_UE) | A multiplayer game exploring physics-driven character movement in Unity and Unreal Engine. | Game physics, multiplayer |

[Browse all 17 projects](https://danielzhong.github.io/?topic=work) for demos, images, and more of my work, including Gaussian splatting and a WebGPU Forward+ renderer in progress. Select a skill above the gallery to find examples that use it.

## How I work

- **Rendering and optimization.** I write GPU workloads and shaders in CUDA, GLSL, and HLSL. I use RenderDoc and NVIDIA Nsight to inspect frames, debug rendering, and investigate performance.
- **Games and tools.** I use C++ and C# for engine and gameplay work, TypeScript for web graphics, and Python for artist tools in Maya and Houdini.

## About the website

The site is a single page built with TypeScript and Vite. A hand-drawn character waves, sits down to code, or offers an envelope as you switch topics. Each scene has a still illustration for reduced motion or unavailable video playback. The gallery and résumé work without WebGL.

- [Profile and contact](index.html) contains the introduction and links. The résumé uses a [PDF](public/assets/resume.pdf) for downloads and a [PNG](public/assets/resume.png) for the preview. Update both together.
- [Project data](src/data/projects.ts) supplies the titles, skills, descriptions, and media. Each filter in [skills.ts](src/skills.ts) matches a project's `stack` entry exactly.
- [Gallery](src/showcase.ts) handles selection and back navigation. [Project details](src/projectDetail.ts) creates the image viewer and video player when a project opens. Local video demos use matching `.mp4`, `.webm`, and `.webp` files in `public/assets/game_project/`.
- [Animation notes](docs/crayon/README.md) cover the source drawings, playback, and transition checks. The rendered clips and fonts are included in the build.

## Build and run locally

Use Node.js 22.12 or newer and npm. The website needs no API keys, external services, or animation rendering step.

```sh
git clone https://github.com/danielzhong/danielzhong.github.io.git
cd danielzhong.github.io
npm ci
npm run dev
```

Open the local URL printed by Vite. To type-check, build, and preview the production site, stop the development server and run the following commands.

```sh
npm run build
npm run preview
```

Vite writes the static site to `dist/`. The [GitHub Actions workflow](.github/workflows/deploy.yml) builds and publishes it to GitHub Pages on pushes to `main`.
