import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base: './' rende il build portabile sia su user-site (olix-boop.github.io)
// sia su project-site (olix-boop.github.io/portfolio). Se serve un percorso
// fisso, sostituirlo con '/<repo-name>/'.
export default defineConfig({
    plugins: [react()],
    base: './',
    build: {
        outDir: 'dist',
        sourcemap: false,
    },
});
