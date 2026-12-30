// @ts-check
import { defineConfig } from 'astro/config';

/** `astro dev` has no Netlify image CDN: serve the original photo instead. */
const devImageCdn = {
  name: 'dev-image-cdn',
  /** @param {import('vite').ViteDevServer} server */
  configureServer(server) {
    server.middlewares.use((request, _response, next) => {
      const url = new URL(request.url ?? '/', 'http://localhost');
      if (url.pathname === '/.netlify/images') request.url = url.searchParams.get('url') ?? request.url;
      next();
    });
  },
};

// The site is fully static, so it needs no adapter.
// https://astro.build/config
export default defineConfig({
  site: 'https://samthegeek.net',

  image: { service: { entrypoint: './src/image-service.mjs' } },

  vite: {
    plugins: [devImageCdn],
    build: {
      // Vite 8 defaults to `baseline-widely-available` (safari16), whose CSS
      // minifier emits Media Queries Level 4 range syntax — `@media (width<=768px)`.
      // That syntax needs Safari 16.4+, so on Safari 16.0-16.3 the responsive
      // breakpoints are dropped and the 900px-min-width desktop layout sticks on
      // phones. Pin the target to keep the pre-Astro-7 `max-width` output.
      cssTarget: ['chrome87', 'edge88', 'firefox78', 'safari14'],
      // Builds on Netlify (and only there) import @netlify/blobs. They fail with
      // exit code 2 unless it is a dependency; CI and local builds don't show it.
      rollupOptions: { external: ['@netlify/blobs'] },
    },
  },
});
