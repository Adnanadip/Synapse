/* Synapse Offline App-Shell Service Worker (v1.0.0) */
const CACHE_NAME = 'synapse-shell-v1';

const APP_SHELL = [
  './',
  './index.html',
  './about.html',
  './manifest.json',
  './asset/logo/logo-icon.svg',
  './asset/logo/logo-full.svg',
  './asset/frontPage/buetLogo.jpg',
  './shared/css/theme.css',
  './shared/css/layout.css',
  './shared/css/home.css',
  './shared/css/about.css',
  './shared/js/theme-toggle.js',
  './shared/js/hub.js',
  './shared/js/pwa.js',
  './shared/js/coverpage-bridge.js',
  './tools/visualizer/index.html',
  './tools/visualizer/workspace.html',
  './tools/visualizer/css/dashboard.css',
  './tools/visualizer/css/workspace.css',
  './tools/visualizer/js/registry.js',
  './tools/visualizer/js/themes.js',
  './tools/visualizer/js/stats-engine.js',
  './tools/visualizer/js/data-engine.js',
  './tools/visualizer/js/exporters.js',
  './tools/visualizer/js/custom-charts.js',
  './tools/visualizer/js/chart-builders.js',
  './tools/visualizer/js/dashboard.js',
  './tools/visualizer/js/workspace.js',
  './tools/coverpage/index.html',
  './tools/coverpage/coverpage.css',
  './tools/coverpage/coverpage.js',
  './tools/pdf-studio/index.html',
  './tools/pdf-studio/pdf-studio.css',
  './tools/pdf-studio/js/scan-filters.js',
  './tools/pdf-studio/js/perspective-crop.js',
  './tools/pdf-studio/js/pdf-render.js',
  './tools/pdf-studio/js/pdf-core.js',
  './tools/pdf-studio/js/layout-builder.js',
  './tools/pdf-studio/js/pdf-studio.js',
  './tools/text-analytics/index.html',
  './tools/text-analytics/text-analytics.css',
  './tools/text-analytics/js/analyzer.js',
  './tools/text-analytics/js/text-analytics.js',
  './tools/image-processor/index.html',
  './tools/image-processor/image-processor.css',
  './tools/image-processor/js/processor.js',
  './tools/image-processor/js/image-processor.js',
  './tools/citations/index.html',
  './tools/citations/citations.css',
  './tools/citations/js/fetchers.js',
  './tools/citations/js/formatters.js',
  './tools/citations/js/citations.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Skip cross-origin API calls (e.g. Crossref / PubMed lookups)
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML pages so updates land fast, falling back to cache offline
  if (req.headers.get('accept') && req.headers.get('accept').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, clone)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then(m => m || caches.match('./index.html')))
    );
    return;
  }

  // Stale-while-revalidate for CSS/JS/images
  event.respondWith(
    caches.match(req).then(cached => {
      const fetchPromise = fetch(req)
        .then(res => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
