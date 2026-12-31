import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'Ciclo & Calma — Migraña y ciclo hormonal',
        short_name: 'CicloCalma',
        description:
          'Registro local de crisis de migraña, menstruación y síntomas diarios para visualizar patrones hormonales.',
        lang: 'es',
        theme_color: '#14212B',
        background_color: '#F6F7F9',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          {src: './pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
          {src: './pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
          {src: './pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
        ],
      },
      workbox: {
        // Solo los alfabetos latinos: el resto se descargaría sin usarse.
        globPatterns: ['**/*.{js,css,html,png,svg}', '**/*-latin-{opsz,400,500,600}-*.woff2'],
      },
    }),
  ],
});
