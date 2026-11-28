import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages altında /<repo-adı>/ yolunda yayınlanır; yerelde kök dizin.
const base = process.env.GITHUB_PAGES_BASE ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Okul Ders Programı',
        short_name: 'Ders Programı',
        description: 'Okul müdürleri için ders programı, nöbet ve yerine görevlendirme uygulaması',
        lang: 'tr',
        theme_color: '#1e40af',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1200 },
  test: { environment: 'node' },
});
