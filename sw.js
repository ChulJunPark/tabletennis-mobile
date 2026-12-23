// 오프라인 캐시: 체육관에서 전파가 약해도 열리게 한다.
// 작은 화면 파일은 판(V)이 바뀔 때 새로 받고, 큰 분석 파일(H)은 내용이 바뀔 때만 다시 받는다. 두 값은 PC에서 올릴 때 채운다.
const V = 'ttm-app-a787f7258a', H = 'ttm-big-062c7444e4';
const APP = ['./', 'index.html', 'style.css', 'app.js', 'engine.js', 'source.js', 'pose.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png'];
const big = (p) => /\/(vendor|models)\//.test(p);
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(APP.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('ttm-') && n !== V && n !== H).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return;
  e.respondWith((async () => {
    const c = await caches.open(big(u.pathname) ? H : V), hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok && r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => {})); return r;
  })());
});
