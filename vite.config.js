import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { resolve } from 'path';
import { existsSync } from 'fs';

// Two pages: index.html is the static homepage, blog.html is the React blog app.
// In dev, send /blog and /blog/<slug> to blog.html so React Router can take over
// (files under public/blog, which have extensions, are left alone). Static pages
// in public/ (the lab, the talk page) are served from their folder's index.html,
// as GitHub Pages does.
const blogFallback = {
  name: 'blog-fallback',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const [path, query] = req.url.split('?');
      if (path === '/blog' || (path.startsWith('/blog/') && !/\.[a-z0-9]+$/i.test(path))) {
        req.url = '/blog.html';
      } else if (path !== '/' && !/\.[a-z0-9]+$/i.test(path)) {
        const dir = path.replace(/\/$/, '');
        if (existsSync(resolve(__dirname, 'public' + dir, 'index.html'))) {
          req.url = dir + '/index.html' + (query ? '?' + query : '');
        }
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
