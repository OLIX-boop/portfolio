# OLIX-boop · Portfolio

Personal portfolio built with **React + TypeScript + Three.js**, deployable to GitHub Pages.

## What it does

- A small cartoon-style moon with real craters, maria and rocks.
- An articulated astronaut (shoulders, elbows, hips, knees) that explores it by hopping in lunar gravity: WASD / arrow keys, or click a spot and it gets there on its own.
- Every project is a structure on the moon: stop in front of one and its project card opens.
- Project index grouped by area (`M` key or the "Projects" button) and direct links via hash, e.g. `/#astpack`.
- Drag to rotate the camera, scroll to zoom, `Space` to jump in place.

## Stack

- Vite 5 + React 18 + TypeScript
- `three`, `@react-three/fiber`, `@react-three/drei`
- No backend: everything runs client-side, a good fit for GitHub Pages

## Local development

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Build

```bash
npm run build
npm run preview
```

## Deploying to GitHub Pages

### Option A — GitHub Actions (recommended)

The [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) workflow takes care of everything:

1. Create a repository (e.g. `OLIX-boop/portfolio`, or `OLIX-boop/OLIX-boop.github.io` for a user site)
2. `git init && git remote add origin <url>`
3. Push to `main`
4. In **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**

On the first push the workflow builds and publishes `./dist` to Pages.

### Option B — Manual deploy with `gh-pages`

```bash
npm run build
npm run deploy
```

This publishes the contents of `dist/` to the `gh-pages` branch. Then in Pages → Source select `gh-pages` / `/ (root)`.

## Base path

`vite.config.ts` uses `base: './'` so the build works both as a user site (`<user>.github.io`) and as a project site (`<user>.github.io/<repo>/`). If you need a fixed path, replace it with `base: '/portfolio/'` (or your repo name).

## Customizing

Projects live in [`src/data/projects.ts`](src/data/projects.ts): each entry has its text, links, color, the shape of its structure (`kind`) and its position on the moon (`site`). The moon's relief, craters and colors are in [`src/moon/world.ts`](src/moon/world.ts), the astronaut's body is in [`src/moon/astronaut.ts`](src/moon/astronaut.ts), and the hop parameters and poses are in [`src/moon/MoonScene.tsx`](src/moon/MoonScene.tsx).
