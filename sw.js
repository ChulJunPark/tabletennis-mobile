// 오프라인 캐시: 체육관에서 전파가 약해도 열리게 한다.
// 작은 화면 파일은 판(V)이 바뀔 때 새로 받고, 큰 분석 파일(H)은 내용이 바뀔 때만 다시 받는다. 두 값은 PC에서 올릴 때 채운다.
const V = 'ttm-app-b40d6ae4a4', H = 'ttm-big-be9dd697a7';
const APP = ['./', 'index.html', 'style.css', 'app.js', 'engine.js', 'source.js', 'pose.js', 'people.js', 'track.js', 'ball.js', 'think.js', 'brain.js', 'doc.js', 'film.js', 'voice.js', 'talk.js', 'speak.js', 'coach.js', 'report.js', 'yt.js', 'chat/chat.js', 'chat/chat.css', 'chat/local.js', 'chat/kb.json', 'ui.js', 'fonts/BarlowCondensed-SemiBold.woff2', 'fonts/BarlowCondensed-Bold.woff2', 'py/tt.zip', 'py/chars.txt', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png'];
const big = (p) => /\/(vendor|models|voice)\//.test(p);
// 여러 코어 계산(SharedArrayBuffer)은 이 두 머리글이 있어야 켜진다. GitHub Pages는 머리글을 바꿀 수 없어 여기서 붙인다.
const iso = (r) => { if (!r || r.status === 0 || r.type === 'opaqueredirect') return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(APP.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('ttm-') && !n.startsWith('ttm-voice') && n !== V && n !== H).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return;
  e.respondWith((async () => {
    const c = await caches.open(big(u.pathname) ? H : V), hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return iso(hit);
    const r = await fetch(e.request); if (r.ok && r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => {})); return iso(r);
  })());
});
