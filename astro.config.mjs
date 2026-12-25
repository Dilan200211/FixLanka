import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import netlify from '@astrojs/netlify';

// https://astro.build/config
export default defineConfig({
  site: 'https://fixlanka.com',
  // Astro 5 hybrid mode: static by default, opt-in SSR via `export const prerender = false`
  output: 'static',
  adapter: netlify(),
  build: {
    inlineStylesheets: 'always',
  },
  integrations: [
    react(),
    tailwind({
      applyBaseStyles: false,
    }),
  ],
  vite: {
    build: {
      target: 'es2022',
    },
    optimizeDeps: {
      exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
    },
  },
});
