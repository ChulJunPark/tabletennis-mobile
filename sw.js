// 오프라인 캐시: 체육관에서 전파가 약해도 열리게 한다.
// 작은 화면 파일은 판(V)이 바뀔 때 새로 받고, 큰 분석 파일(H)은 내용이 바뀔 때만 다시 받는다. 두 값은 PC에서 올릴 때 채운다.
const V = 'ttm-app-153611eb76', H = 'ttm-big-6fa7538d70', BIGS = {"models/NOTICE.txt":"4324746581","models/ball.onnx":"c049166eb5","models/det.onnx":"4cfad29cd3","models/live_full.bin":"d8f4819508","models/live_lite.bin":"350021196f","models/ocr_det.onnx":"61be59ddd4","models/ocr_rec.onnx":"654bd48235","models/pose.a.onnx":"4bdcfa0f08","models/pose.b.onnx":"180a8a2d0d","vendor/live/LICENSE":"75dbe036e9","vendor/live/vision.mjs":"6075d0f5b2","vendor/live/vision_wasm_internal.js":"f4d4d85dad","vendor/live/vision_wasm_internal.wasm":"c78959608a","vendor/mediabunny.LICENSE":"d7e3ed5ac1","vendor/mediabunny.min.mjs":"8e7e9cfb33","vendor/ort/LICENSE":"7311f2036f","vendor/ort/ort-wasm-simd-threaded.mjs":"094649cf3d","vendor/ort/ort-wasm-simd-threaded.wasm":"b8178b4acd","vendor/ort/ort.wasm.min.mjs":"8716ad5e5d","vendor/py/numpy-2.4.6-cp314-cp314-pyemscripten_2026_0_wasm32.whl":"ec6f8e5494","vendor/py/pyodide-lock.json":"eecbf0471c","vendor/py/pyodide.asm.mjs":"4905311ae5","vendor/py/pyodide.asm.wasm":"7d0467b628","vendor/py/pyodide.mjs":"1ffbcb2aa9","vendor/py/python_stdlib.zip":"5f5d83c6c9","voice/LICENSE":"2a2f225198","voice/MODEL_LICENSE.txt":"e6ab935ad6","voice/NOTICE.txt":"8cf6039c2f","voice/duration_predictor.int8.onnx":"7506c67819","voice/index.json":"4def38ce98","voice/text_encoder.int8.onnx.00":"c9ec45fea2","voice/text_encoder.int8.onnx.01":"995765d313","voice/tts.json":"310fe80fdb","voice/unicode_indexer.bin":"dce04a22e5","voice/vector_estimator.int8.onnx.00":"8ef0e538ac","voice/vector_estimator.int8.onnx.01":"e229a57813","voice/vector_estimator.int8.onnx.02":"29f9d4c86d","voice/vector_estimator.int8.onnx.03":"044099ace4","voice/vocoder.int8.onnx.00":"71c065dfdb","voice/vocoder.int8.onnx.01":"7aaa40ffa4","voice/voice.bin":"fc340c3e02"};
const APP = ['./', 'index.html', 'style.css', 'app.js', 'engine.js', 'source.js', 'pose.js', 'people.js', 'track.js', 'ball.js', 'think.js', 'brain.js', 'doc.js', 'film.js', 'filmjob.js', 'jobs.js', 'voice.js', 'talk.js', 'speak.js', 'coach.js', 'report.js', 'yt.js', 'chat/chat.js', 'chat/chat.css', 'chat/local.js', 'chat/scene.js', 'chat/kb.json', 'live.js', 'livecore.js', 'cmp.js', 'swingcmp_m.js', 'cue/M1.mp3', 'cue/F1.mp3', 'ui.js', 'upd.js', 'ver.json', 'fonts/BarlowCondensed-SemiBold.woff2', 'fonts/BarlowCondensed-Bold.woff2', 'py/tt.zip', 'py/chars.txt', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png'];
const big = (p) => /\/(vendor|models|voice)\//.test(p);
// 여러 코어 계산(SharedArrayBuffer)은 이 두 머리글이 있어야 켜진다. GitHub Pages는 머리글을 바꿀 수 없어 여기서 붙인다.
const iso = (r) => { if (!r || r.status === 0 || r.type === 'opaqueredirect') return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
// 새 버전은 뒤에서 다 받아 두고 기다린다. 화면(upd.js)이 하던 일이 없을 때 'go'를 보내면 그때 바꾼다. 앱을 완전히 닫았다 열어도 바뀐다.
// 파일 이름 뒤의 ?v= 는 깃허브의 중간 저장소가 예전 파일을 주지 않게 하려는 것이다.
const get = async (u) => { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + V, { cache: 'reload' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r; };
const sha = async (r) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await r.arrayBuffer()))].slice(0, 5).map((b) => b.toString(16).padStart(2, '0')).join('');
const olds = async (p) => (await caches.keys()).filter((n) => n.startsWith(p) && n !== V && n !== H);
/** 전에 받아 둔 큰 파일은 내용이 그대로면 옮겨 쓰고, 바뀐 것만 새로 받는다. 못 하면 쓸 때 받는다. */
async function carry() {
  const root = new URL('./', location.href).href; let to = null;
  for (const n of await olds('ttm-big-')) { const c = await caches.open(n); to ||= await caches.open(H);
    for (const q of await c.keys()) try { const p = decodeURI(q.url.split('?')[0].slice(root.length)); if (!BIGS[p] || await to.match(q.url, { ignoreSearch: true })) continue; const r = await c.match(q); await to.put(p, r && await sha(r.clone()) === BIGS[p] ? r : await get(p)); } catch (e) { console.warn(e); } }
}
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const was = await olds('ttm-app-'), c = await caches.open(V); await Promise.all(APP.map(async (u) => c.put(u, await get(u)))); await carry();
  let waits = false; for (const n of was) if (await (await caches.open(n)).match('upd.js')) waits = true; // 처음 받을 때와, 기다리는 법을 모르는 예전 화면에서는 바로 바꾼다
  if (!waits) await self.skipWaiting();
})()));
self.addEventListener('message', (e) => { if (e.data !== 'go') return; e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((L) => L.filter((c) => c.url.startsWith(registration.scope)).length > 1 ? e.source.postMessage('upd-others') : self.skipWaiting())); }); // 다른 창에서도 쓰는 중이면 바꾸지 않는다
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('ttm-') && !n.startsWith('ttm-voice') && n !== V && n !== H).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return;
  e.respondWith((async () => {
    const c = await caches.open(big(u.pathname) ? H : V), hit = await c.match(e.request, { ignoreSearch: true }); if (hit) return iso(hit);
    const r = await fetch(e.request); if (r.ok && r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => {})); return iso(r);
  })());
});
