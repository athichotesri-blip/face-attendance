// ============================================================
//  🌾 Service Worker for Smart Sugarcane Harvester Attendance PWA (V10)
//  ⚡ Hybrid Cache Strategy:
//     - Cache-First for AI Models & Fonts & CDN Libs (Ultra-fast startup 0ms)
//     - Network-First for HTML/JS/CSS (Always fresh app code)
// ============================================================

const CACHE_NAME = 'cane-pwa-cache-v15';

const STATIC_ASSETS = [
  './',
  './index.html',
  './scan.html',
  './register.html',
  './manifest.json',
  './apple-touch-icon.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/api-config.js',
  './models/tiny_face_detector_model-weights_manifest.json',
  './models/tiny_face_detector_model-shard1',
  './models/face_landmark_68_model-weights_manifest.json',
  './models/face_landmark_68_model-shard1',
  './models/face_recognition_model-weights_manifest.json',
  './models/face_recognition_model-shard1',
  './models/face_recognition_model-shard2'
];

// Install Event: Pre-cache static assets and local AI models
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('⚡ [SW] Pre-cache warning:', err);
      });
    })
  );
});

// Activate Event: Clear all old caches immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event: Smart Hybrid Strategy
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip Google Apps Script and non-GET requests
  if (url.origin.includes('script.google.com') || event.request.method !== 'GET') {
    return;
  }

  // 1. Cache-First for AI Models, heavy CDN libraries, fonts, and images
  const isModelOrStatic = url.pathname.includes('/models/') || 
                          url.hostname.includes('jsdelivr.net') || 
                          url.hostname.includes('fonts.gstatic.com') ||
                          url.pathname.endsWith('.png') ||
                          url.pathname.endsWith('.svg');

  if (isModelOrStatic) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // 2. Network-First Strategy for HTML / JS code
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request);
      })
  );
});
