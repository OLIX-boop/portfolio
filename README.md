# OLIX-boop · Portfolio

Portfolio personale in **React + TypeScript + Three.js**, deployabile su GitHub Pages.

## Cosa fa

- Sfera aesthetic centrale (mesh icosaedrico distorto da un noise GLSL, gradiente viola/rosa/ciano + fresnel iridescente).
- Anello di cubi 3D che orbitano attorno alla sfera, ognuno è un link cliccabile.
- La rotella del mouse (o drag su touch, o frecce della tastiera) ruota l'anello e mette a fuoco il link "davanti".
- Cliccando un cubo, o la card sotto il link in focus, si apre la pagina relativa.

## Stack

- Vite 5 + React 18 + TypeScript
- `three`, `@react-three/fiber`, `@react-three/drei`
- Nessun backend: tutto client-side, perfetto per GitHub Pages

## Sviluppo locale

```bash
npm install
npm run dev
```

Aprire `http://localhost:5173`.

## Build

```bash
npm run build
npm run preview
```

## Deploy su GitHub Pages

### Opzione A — GitHub Actions (consigliata)

Lo workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) si occupa di tutto:

1. Crea un repository (es. `OLIX-boop/portfolio` oppure `OLIX-boop/OLIX-boop.github.io` per un user-site)
2. `git init && git remote add origin <url>`
3. Push su `main`
4. In **Settings → Pages → Build and deployment → Source**, scegli **GitHub Actions**

Al primo push il workflow buildereà e pubblicherà `./dist` su Pages.

### Opzione B — Deploy manuale con `gh-pages`

```bash
npm run build
npm run deploy
```

Pubblica il contenuto di `dist/` sul branch `gh-pages`. Poi in Pages → Source seleziona `gh-pages` / `/ (root)`.

## Path di base

`vite.config.ts` usa `base: './'` per restare portabile sia su user-site (`<user>.github.io`) sia su project-site (`<user>.github.io/<repo>/`). Se serve un percorso fisso, sostituire con `base: '/portfolio/'` (o il nome del repo).

## Personalizzare

I link mostrati sui cubi sono in [`src/data/links.ts`](src/data/links.ts) — aggiungi, rimuovi o cambia colore liberamente. Il numero di cubi nell'anello è dato dalla lunghezza dell'array.
