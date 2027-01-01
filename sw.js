/* Synapse Offline App-Shell & Vendor CDN Service Worker (v1.1.0) */
const CACHE_NAME = 'synapse-shell-v2';
const VENDOR_CACHE = 'synapse-vendor-v1';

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

const VENDOR_ASSETS = [
  'https://cdn.plot.ly/plotly-2.35.2.min.js',
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
];

const TRUSTED_VENDOR_ORIGINS = new Set([
  'https://cdn.plot.ly',
  'https://cdn.jsdelivr.net',
  'https://unpkg.com',
  'https://cdnjs.cloudflare.com',
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com'
]);

self.addEventListener('install', event => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL).catch(() => {})),
      caches.open(VENDOR_CACHE).then(cache =>
        Promise.all(
          VENDOR_ASSETS.map(url =>
            fetch(url, { mode: 'cors' })
              .then(res => (res && res.ok ? cache.put(url, res) : null))
              .catch(() => null)
          )
        )
      )
    ]).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== VENDOR_CACHE)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Trusted CDN vendor libraries & fonts: Cache-first for true offline use
  if (TRUSTED_VENDOR_ORIGINS.has(url.origin)) {
    event.respondWith(
      caches.open(VENDOR_CACHE).then(cache =>
        cache.match(req).then(cached => {
          if (cached) return cached;
          return fetch(req).then(res => {
            if (res && (res.ok || res.type === 'opaque')) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          });
        })
      )
    );
    return;
  }

  // Skip other cross-origin APIs (e.g. Crossref DOI / PubMed PMID)
  if (url.origin !== self.location.origin) return;

  // Same-origin HTML: Network-first with offline cache fallback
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

  // Same-origin CSS/JS/images: Stale-while-revalidate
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
