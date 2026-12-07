import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { getApexOrigin } from './src/lib/domain-anchor.ts';

export default defineConfig({
  site: getApexOrigin(),
  output: 'static',
  trailingSlash: 'always',
  vite: {
    plugins: [tailwindcss()],
  },
});
