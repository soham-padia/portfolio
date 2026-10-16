import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { resolve } from 'path';

// Two pages: index.html is the static homepage, blog.html is the React blog app.
// In dev, send /blog and /blog/<slug> to blog.html so React Router can take over
// (files under public/blog, which have extensions, are left alone).
const blogFallback = {
  name: 'blog-fallback',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const path = req.url.split('?')[0];
      if (path === '/blog' || (path.startsWith('/blog/') && !/\.[a-z0-9]+$/i.test(path))) {
        req.url = '/blog.html';
      }
      next();
    });
  },
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), blogFallback],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        blog: resolve(__dirname, 'blog.html'),
      },
    },
  },
  css: {
    postcss: {
      plugins: [
        tailwindcss(),
        autoprefixer()
      ],
    },
  },
});
