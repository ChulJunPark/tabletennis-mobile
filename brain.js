// 분석 두뇌(작업자): PC 프로그램의 파이썬 분석 모듈을 이 휴대폰의 브라우저 안에서 그대로 돌린다(Pyodide + numpy). 화면이 멈추지 않게 따로 돈다.
import { loadPyodide } from './vendor/py/pyodide.mjs';
let py = null, busy = null;
async function start() {
  const base = new URL('./', import.meta.url).href;
  const p = await loadPyodide({ indexURL: base + 'vendor/py/', packageBaseUrl: base + 'vendor/py/', checkIntegrity: false, stdout: () => {}, stderr: (m) => console.warn(m) });
  await p.loadPackage('numpy', { messageCallback: () => {} });
  const z = await fetch(base + 'py/tt.zip'); if (!z.ok) throw new Error('분석 모듈을 받지 못했습니다(' + z.status + ').');
  p.unpackArchive(await z.arrayBuffer(), 'zip', { extractDir: '/lib/tt' });
  p.runPython('import sys\nsys.path.insert(0, "/lib/tt")\nimport phone'); py = p;
}
/* 화면 점수판 읽기: 판단은 PC의 scoreboard.py, 글자 모델(PP-OCRv3)은 onnxruntime-web으로 돌린다 */
let B = null, O = null;
async function eyes() { if (O) return O; const M = await import('./vendor/ort/ort.wasm.min.mjs'); M.env.wasm.wasmPaths = new URL('./vendor/ort/', import.meta.url).href; M.env.wasm.numThreads = self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined' ? Math.min(4, navigator.hardwareConcurrency || 4) : 1; M.env.logLevel = 'error'; O = { M }; for (const k of ['det', 'rec']) O[k] = await M.InferenceSession.create(new URL(`./models/ocr_${k}.onnx`, import.meta.url).href, { executionProviders: ['wasm'] }); return O; }
async function board(q) {
  if (q.names) { const o = await eyes(), m = py.pyimport('board'); m.load_chars(await (await fetch(new URL('./py/chars.txt', import.meta.url))).text()); const n = py.toPy(q.names); B?.destroy(); B = m.Reader(n); n.destroy(); m.destroy(); return 1; }
  if (q.end) { const r = B.result(); B.destroy(); B = null; for (const k of ['det', 'rec']) await O[k].release?.(); O = null; return JSON.parse(r); }
  const u = py.toPy(q.px); B.frame(q.t, u, q.w, q.h); u.destroy();
  for (let g = 0; g < 40; g++) { const L = JSON.parse(B.step()); if (!L.length) break; for (const [k, kind, dims] of L) { const p = B.data(k), a = p.toJs(); p.destroy(); const s = O[kind], r = (await s.run({ [s.inputNames[0]]: new O.M.Tensor('float32', a, dims) }))[s.outputNames[0]], v = py.toPy(new Uint8Array(r.data.buffer, r.data.byteOffset, r.data.byteLength)); B.give(k, v, py.toPy(r.dims)); v.destroy(); r.dispose?.(); } }
  return { found: B.found, stop: B.hopeless() };
}
onmessage = async (e) => {
  const { id, job, board: q } = e.data;
  try { await (busy ||= start().catch((x) => { busy = null; throw x; })); if (q) return postMessage({ id, out: await board(q) }); if (!job) return postMessage({ id, out: 'ready' });
    const f = py.globals.get('phone').run, r = f(typeof job === 'string' ? job : JSON.stringify(job)); f.destroy?.(); postMessage({ id, out: r });
  } catch (x) { postMessage({ id, err: String(x.message || x).split('\n').filter(Boolean).slice(-1)[0] }); }
};
