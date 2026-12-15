import { defineConfig } from 'vite';

// A service worker that keeps every built file, so the installed app works offline and starts
// instantly. A new build gets a new cache name; the app updates the next time it opens online.
const serviceWorker = {
  name: 'service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = ['./', ...Object.keys(bundle).map((f) => './' + f), './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];
    const version = Date.now().toString(36);
    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: `const CACHE = 'md-edit-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Pages (also opening a file from Explorer) get the app shell.
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.match(key, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
`,
    });
  },
};

export default defineConfig({
  base: './',
  build: { target: 'es2022' },
  plugins: [serviceWorker],
});
