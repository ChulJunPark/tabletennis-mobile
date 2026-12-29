// 해설 음성(작업자): Supertonic 3를 휴대폰 안에서 돌린다. 코드 MIT, 모델 OpenRAIL-M.
// 앱과 함께 올린 가벼운 판(voice/ 폴더, int8, 약 145MB)을 쓰고, 없으면 원본(약 400MB)을 Hugging Face에서 받는다.
// 계산 순서는 supertone-inc/supertonic 저장소의 web/helper.js를 따랐다.
import { speakable, chunks, pauseAfter, trim } from './speak.js';
const HUB = 'https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46/', BOX = 'ttm-voice-3';
let M = null, S = null, up = null; const sty = {};
async function get(path, on) {
  const url = HUB + path, c = await caches.open(BOX).catch(() => null), hit = await c?.match(url); if (hit) return new Uint8Array(await hit.arrayBuffer());
  const r = await fetch(url, { mode: 'cors', credentials: 'omit' }); if (!r.ok) throw new Error('음성 파일을 받지 못했습니다(' + r.status + ').');
  const n = +r.headers.get('content-length') || 0, rd = r.body.getReader(), P = []; let k = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; P.push(value); k += value.length; on?.(k, n); }
  const b = new Blob(P); try { await c?.put(url, new Response(b)); } catch (e) { console.warn('저장 공간이 모자라 음성 파일을 보관하지 못함', e); } return new Uint8Array(await b.arrayBuffer());
}
const js = async (p) => JSON.parse(new TextDecoder().decode(await get(p)));
async function start(on) {
  const iso = self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'; M = await import('./vendor/ort/ort.wasm.min.mjs'); M.env.wasm.wasmPaths = new URL('./vendor/ort/', import.meta.url).href; M.env.wasm.numThreads = iso ? Math.min(+/^t(\d)$/.exec(self.name)?.[1] || 4, navigator.hardwareConcurrency || 4) : 1; M.env.logLevel = 'error';
  const names = [['dp', 'duration_predictor'], ['te', 'text_encoder'], ['ve', 'vector_estimator'], ['vo', 'vocoder']], N = {}, opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }; let cfg, idx, i = 0;
  const near = await fetch('./voice/index.json').then((r) => r.ok ? r.json() : null).catch(() => null);
  if (near) { const all = Object.values(near).reduce((a, f) => a + f.size, 0); let got = 0; const load = async (n) => { const f = near[n], o = new Uint8Array(f.size); let k = 0; for (const p of f.parts) { const r = await fetch('./voice/' + p); if (!r.ok) throw new Error('음성 파일을 받지 못했습니다(' + r.status + ').'); const b = new Uint8Array(await r.arrayBuffer()); o.set(b, k); k += b.length; got += b.length; on(`해설 음성 준비 중 ${Math.round(got / 1e6)}MB / ${Math.round(all / 1e6)}MB`); } if (k !== f.size) throw new Error('음성 파일이 덜 받아졌습니다. 다시 눌러 주세요.'); return o; };
    cfg = JSON.parse(new TextDecoder().decode(await load('tts.json'))); idx = new Int32Array((await load('unicode_indexer.bin')).buffer); const v = (await load('voice.bin')).buffer, d = [...new BigInt64Array(v, 0, 6)].map(Number), q = new Float32Array(v, 48), n1 = d[1] * d[2], n2 = d[4] * d[5]; // 목소리 순서는 여자 1~5, 남자 1~5
    ['F1', 'F2', 'F3', 'F4', 'F5', 'M1', 'M2', 'M3', 'M4', 'M5'].forEach((k, j) => { sty[k] = { ttl: new M.Tensor('float32', q.slice(j * n1, (j + 1) * n1), [1, d[1], d[2]]), dp: new M.Tensor('float32', q.slice(d[0] * n1 + j * n2, d[0] * n1 + (j + 1) * n2), [1, d[4], d[5]]) }; });
    for (const [k, f] of names) N[k] = await M.InferenceSession.create(await load(f + '.int8.onnx'), opt);
  } else { cfg = await js('onnx/tts.json'); idx = await js('onnx/unicode_indexer.json'); for (const [k, f] of names) { i++; N[k] = await M.InferenceSession.create(await get(`onnx/${f}.onnx`, (a, b) => on(`해설 음성 받는 중 ${i}/4, ${Math.round(a / 1e6)}MB${b ? ' / ' + Math.round(b / 1e6) + 'MB' : ''}`)), opt); } }
  S = { cfg, idx, N };
}
async function style(v) { if (sty[v]) return sty[v]; const j = await js(`voice_styles/${v}.json`), t = (o) => new M.Tensor('float32', Float32Array.from(o.data.flat(Infinity)), o.dims); return sty[v] = { ttl: t(j.style_ttl), dp: t(j.style_dp) }; }
let LANG = 'ko'; function norm(t) {
  t = speakable(t, LANG).normalize('NFKD').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]+/gu, ''); for (const [a, b] of [['–', '-'], ['—', '-'], ['‑', '-'], ['_', ' '], ['“', '"'], ['”', '"'], ['‘', "'"], ['’', "'"], ['[', ' '], [']', ' '], ['|', ' '], ['/', ' '], ['#', ' '], ['→', ', '], ['·', ', ']]) t = t.replaceAll(a, b);
  t = t.replace(/["♥☆♡©\\]/g, '').replace(/ ([,.!?;:])/g, '$1').replace(/\s+/g, ' ').trim(); if (!/[.!?;:,')\]}…]$/.test(t)) t += '.'; return `<${LANG}>${t}</${LANG}>`;
}
const cat = (a) => { const o = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };
async function one(text, st, steps, speed) {
  const { cfg, idx, N } = S, T = (ty, d, s) => new M.Tensor(ty, d, s), p = norm(text), n = p.length, ids = new BigInt64Array(n); for (let j = 0; j < n; j++) { const c = p.charCodeAt(j); ids[j] = BigInt(c < idx.length ? idx[c] : -1); }
  const id = T('int64', ids, [1, n]), tm = T('float32', new Float32Array(n).fill(1), [1, 1, n]); const dur = (await N.dp.run({ text_ids: id, style_dp: st.dp, text_mask: tm })).duration.data[0] / speed, emb = (await N.te.run({ text_ids: id, style_ttl: st.ttl, text_mask: tm })).text_emb;
  const sr = cfg.ae.sample_rate, ch = cfg.ae.base_chunk_size * cfg.ttl.chunk_compress_factor, wl = Math.floor(dur * sr), L = Math.max(1, Math.floor((wl + ch - 1) / ch)), D = cfg.ttl.latent_dim * cfg.ttl.chunk_compress_factor; let x = new Float32Array(D * L); for (let i = 0; i < x.length; i++) x[i] = Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random());
  const lm = T('float32', new Float32Array(L).fill(1), [1, 1, L]); for (let s = 0; s < steps; s++) { const r = await N.ve.run({ noisy_latent: T('float32', x, [1, D, L]), text_emb: emb, style_ttl: st.ttl, latent_mask: lm, text_mask: tm, current_step: T('float32', Float32Array.of(s), [1]), total_step: T('float32', Float32Array.of(steps), [1]) }); x = Float32Array.from(r.denoised_latent.data); r.denoised_latent.dispose?.(); }
  const w = (await N.vo.run({ latent: T('float32', x, [1, D, L]) })).wav_tts.data; return trim(w.subarray(0, Math.min(w.length, wl)), sr); // 모델이 앞뒤에 붙이는 0.5~0.8초 빈 소리를 잘라 낸다(조각 사이 쉼은 재생하는 쪽이 정한다)
}
onmessage = async ({ data: { texts, voice, steps = 5, speed = 1.05, one: line, lang = 'ko' } }) => { LANG = lang; // 5단계: 8단계와 알아듣는 정도가 같고 1.6배 빠르다(받아쓰기 시험)
  if (line) { // 해설 듣기: 한 덩어리씩, 모델은 켜 둔 채로
    try { await (up ||= start((m) => postMessage({ say: m }))); const t0 = performance.now(), a = await one(line, await style(voice), steps, speed); postMessage({ one: a, sr: S.cfg.ae.sample_rate, ms: performance.now() - t0 }, [a.buffer]); } catch (e) { postMessage({ err: String(e.message || e) }); } return;
  }
  try { await start((m) => postMessage({ say: m })); const st = await style(voice), sr = S.cfg.ae.sample_rate, out = []; for (let i = 0; i < texts.length; i++) { postMessage({ say: `해설 음성 만드는 중 ${i + 1}/${texts.length}` }); if (!texts[i]) { out.push(null); continue; } const a = []; let gap = 0; for (const c of chunks(texts[i])) { if (a.length) a.push(new Float32Array(Math.round(gap * sr))); a.push(await one(c, st, steps, speed)); gap = pauseAfter(c); } const w = cat(a); out.push(w); postMessage({ i, a: w, sr }); }
    postMessage({ out, sr }, out.filter(Boolean).map((x) => x.buffer));
  } catch (e) { postMessage({ err: String(e.message || e) }); }
};
