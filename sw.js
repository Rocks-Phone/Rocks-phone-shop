// Service worker — offline cache for Rock's Phone shop app
const CACHE = 'rocks-phone-v3';
const FILES = ['index.html','track.html','styles.css','app.js','sync.js','manifest.json','icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('fetch', e => { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).catch(()=>caches.match('index.html')))); });
