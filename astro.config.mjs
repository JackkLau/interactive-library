import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';
import { relative } from 'node:path';

const { SITE_URL } = loadEnv(process.env.NODE_ENV || 'production', process.cwd(), 'SITE_');

// Books are plain input files, outside Astro's normal content collections.
// Invalidate getStaticPaths as well as refreshing the visible shelf.
const watchBooks = {
  name: 'watch-library-books',
  configureServer(server) {
    let pending;
    server.watcher.on('all', (_event, file) => {
      const name = relative(server.config.root, file).replaceAll('\\', '/');
      if (!/^(books\/)?[^./][^/]*\.html?$/i.test(name)) return;
      clearTimeout(pending);
      pending = setTimeout(() => {
        for (const env of Object.values(server.environments)) {
          if (env.name !== 'client') env.hot.send('astro:content-changed', {});
        }
        server.environments.client.hot.send({ type: 'full-reload', path: '*' });
      }, 150);
    });
  },
};

export default defineConfig({
  site: SITE_URL || 'http://localhost:4321',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  compressHTML: false,
  vite: { plugins: [tailwindcss(), watchBooks] },
});
