// Service worker — offline cache for Rock's Phone shop app (v3.1.5: digital loyalty card + nearby reminder + today-offer mass promo)
const CACHE = 'rocks-phone-v3-1-7';
const FILES = ['index.html','track.html','styles.css','icons.js','app.js','sync.js','manifest.json','icon.svg','version.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil((async()=>{
  // Drop old caches, then tell open pages a new version is ready.
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
  try{
    const r = await fetch('version.json', {cache:'no-store'});
    const j = await r.json();
    const cs = await self.clients.matchAll();
    cs.forEach(c => c.postMessage({type:'UPDATE_READY', version:j.version}));
  }catch(err){}
  await self.clients.claim();
 })())});
self.addEventListener('message', e => { if(e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', e => { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).catch(()=>caches.match('index.html')))); });
