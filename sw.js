const CACHE='enochian-calendar-v2';
const APP_BASE=new URL('./',self.location.href);
const CORE=['./','index.html','styles.css','app.js','manifest.webmanifest','icon.svg','icon-512.png','privacy.html'].map(p=>new URL(p,APP_BASE).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==APP_BASE.origin)return;e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request).then(r=>{if(e.request.method==='GET'&&r.ok&&u.pathname.startsWith(APP_BASE.pathname)){const copy=r.clone();caches.open(CACHE).then(x=>x.put(e.request,copy))}return r}).catch(()=>caches.match(new URL('index.html',APP_BASE).href)))}));
