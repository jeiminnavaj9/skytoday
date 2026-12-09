// @ts-check
import { defineConfig } from 'astro/config';

// Static output on GitHub Pages, as a project site under /skytoday/.
// With a custom domain later: set `site` to it and `base` to '/'.
export default defineConfig({
  output: 'static',
  site: 'https://jeiminnavaj9.github.io',
  base: '/skytoday',
});
