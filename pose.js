// 사람·관절 찾기. PC 프로그램과 같은 계열의 모델(YOLOX-tiny 사람 찾기 + RTMPose-m 관절 26점)을 onnxruntime-web으로 돌린다.
// 관절 번호는 분석 계산부가 쓰는 33점 순서로 바꿔 돌려준다(33 머리 끝, 34 목). 값은 [x, y, 믿음(0~1)].

const PW = 192, PH = 256, DS = 416, MEAN = [123.675, 116.28, 103.53], STD = [58.395, 57.12, 57.375];
const MAP = [0, -1, 1, -1, -1, 2, -1, 3, 4, -1, -1, 5, 6, 7, 8, 9, 10, -1, -1, -1, -1, -1, -1, 11, 12, 13, 14, 15, 16, 24, 25, 20, 21, 17, 18];
let O = null, SP = null, SD = null, threads = 0, busy = null;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true, alpha: false }); x.imageSmoothingQuality = 'medium'; return x; };
let XP, XD; const FP = new Float32Array(3 * PW * PH), FD = new Float32Array(3 * DS * DS);
export const ortNow = () => O;
export const poseKind = () => SP ? `RTMPose-m (CPU ${threads}개)` : '';
const at = (p) => new URL(p, import.meta.url).href;
const late = (p, ms, m) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(m)), ms))]);

async function load(url, on) { // 받는 양을 보여 주며 읽는다
  const r = await fetch(at(url)); if (!r.ok) throw new Error('분석 파일을 받지 못했습니다(' + r.status + '). 인터넷 연결을 확인해 주세요.');
  const n = +r.headers.get('content-length') || 0; if (!r.body?.getReader) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(), P = []; let have = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; P.push(value); have += value.length; on?.(have, n); }
  const o = new Uint8Array(have); let k = 0; for (const p of P) { o.set(p, k); k += p.length; } return o;
}
/** 처음 한 번만 준비한다. on(문구) */
export function initPose(on, force1) { return busy ||= start(on, force1).catch((e) => { busy = null; throw e; }); }
async function start(on, force1) {
  const mb = (a) => Math.round(a / 1e6), say = (n) => (a, b) => on?.(`${n} 받는 중 ${mb(a)}MB${b ? ' / ' + mb(b) + 'MB' : ''}`);
  const bd = await load('./models/det.onnx', say('사람 찾기 모델')), pa = await load('./models/pose.a.onnx', say('관절 모델 1/2')), pb = await load('./models/pose.b.onnx', say('관절 모델 2/2')), bp = new Uint8Array(pa.length + pb.length); bp.set(pa); bp.set(pb, pa.length); // 큰 파일을 둘로 나눠 둔 것을 잇는다
  on?.('관절 모델을 준비하는 중입니다.');
  const go = async (n, tag) => {
    const M = await import('./vendor/ort/ort.wasm.min.mjs' + tag); M.env.wasm.wasmPaths = at('./vendor/ort/'); M.env.wasm.numThreads = n; M.env.logLevel = 'error';
    const op = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }; const d = await M.InferenceSession.create(bd, op), p = await M.InferenceSession.create(bp, op);
    await p.run({ input: new M.Tensor('float32', FP, [1, 3, PH, PW]) }); return [M, d, p];
  };
  const want = !force1 && self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined' ? Math.max(1, Math.min(4, navigator.hardwareConcurrency || 4)) : 1;
  let r = null; if (want > 1) { try { r = await late(go(want, ''), 25000, '여러 코어 준비 시간 초과'); threads = want; } catch (e) { console.warn('threads', e); } } // 여러 코어로 못 켜면 한 코어로 다시
  if (!r) { r = await go(1, '?one'); threads = 1; }
  [O, SD, SP] = r; XP = mk(PW, PH); XD = mk(DS, DS); return poseKind();
}
function put(fr, x, S, b, dw, dh, W, H) { // 화면 밖으로 나간 부분은 검게 두고 그린다. b: 작업 좌표 상자
  x.fillStyle = '#000'; x.fillRect(0, 0, dw, dh); const kx = dw / b.w, ky = dh / b.h, x0 = Math.max(0, b.x), y0 = Math.max(0, b.y), x1 = Math.min(W, b.x + b.w), y1 = Math.min(H, b.y + b.h); if (x1 - x0 < 2 || y1 - y0 < 2) return;
  x.save(); x.translate((x0 - b.x) * kx, (y0 - b.y) * ky); fr.draw(x, x0 * S, y0 * S, (x1 - x0) * S, (y1 - y0) * S, (x1 - x0) * kx, (y1 - y0) * ky); x.restore();
}
/** 한 사람의 관절. box는 사람 상자(작업 좌표), v = {S, W, H} */
export async function poseAt(fr, box, v) {
  let w = box.w, h = box.h; if (w > h * PW / PH) h = w * PH / PW; else w = h * PW / PH; w *= 1.25; h *= 1.25;
  const b = { x: box.x + box.w / 2 - w / 2, y: box.y + box.h / 2 - h / 2, w, h }; put(fr, XP, v.S, b, PW, PH, v.W, v.H);
  const d = XP.getImageData(0, 0, PW, PH).data, n = PW * PH; for (let i = 0, j = 0; i < n; i++, j += 4) { FP[i] = (d[j] - MEAN[0]) / STD[0]; FP[n + i] = (d[j + 1] - MEAN[1]) / STD[1]; FP[2 * n + i] = (d[j + 2] - MEAN[2]) / STD[2]; }
  const r = await SP.run({ input: new O.Tensor('float32', FP, [1, 3, PH, PW]) }), X = r.simcc_x.data, Y = r.simcc_y.data, nx = PW * 2, ny = PH * 2, raw = [];
  const peak = (a, o, m) => { let k = 0, mx = -1e9; for (let i = 0; i < m; i++) if (a[o + i] > mx) { mx = a[o + i]; k = i; } let f = k; if (k > 0 && k < m - 1) { const l = a[o + k - 1], q = a[o + k + 1], e = l - 2 * mx + q; if (e < -1e-6) f += Math.max(-0.5, Math.min(0.5, 0.5 * (l - q) / e)); } return [f, mx]; };
  for (let j = 0; j < 26; j++) { const [px, sx] = peak(X, j * nx, nx), [py, sy] = peak(Y, j * ny, ny), s = Math.min(sx, sy); raw.push([b.x + px / nx * w, b.y + py / ny * h, Math.max(0, Math.min(1, 1.6 * s - 0.05))]); }
  for (const t of Object.values(r)) t.dispose?.(); return MAP.map((m) => m < 0 ? [0, 0, 0] : raw[m]);
}
/** 화면 속 사람 모두. region을 주면 그 안만 크게 본다. 옷 색 특징(sig)을 함께 준다. */
export async function detectPeople(fr, v, region) {
  const g = region || { x: 0, y: 0, w: v.W, h: v.H }, k = DS / Math.max(g.w, g.h), w = Math.round(g.w * k), h = Math.round(g.h * k);
  XD.fillStyle = 'rgb(114,114,114)'; XD.fillRect(0, 0, DS, DS); fr.draw(XD, g.x * v.S, g.y * v.S, g.w * v.S, g.h * v.S, w, h);
  const im = XD.getImageData(0, 0, DS, DS).data, n = DS * DS; for (let i = 0, j = 0; i < n; i++, j += 4) { FD[i] = im[j + 2]; FD[n + i] = im[j + 1]; FD[2 * n + i] = im[j]; }
  const r = await SD.run({ input: new O.Tensor('float32', FD, [1, 3, DS, DS]) }), D = r.dets.data, out = [];
  for (let i = 0; i + 4 < D.length; i += 5) {
    const s = D[i + 4]; if (!(s > 0.35)) continue; const a = Math.max(0, D[i]), b = Math.max(0, D[i + 1]), c = Math.min(w, D[i + 2]), e = Math.min(h, D[i + 3]); if (c - a < 6 || e - b < 12) continue;
    out.push({ x: g.x + a / k, y: g.y + b / k, w: (c - a) / k, h: (e - b) / k, s, sig: sigOf(im, a, b, c, e) });
  }
  for (const t of Object.values(r)) t.dispose?.(); return out.sort((p, q) => q.w * q.h - p.w * p.h);
}
function sigOf(im, a, b, c, e) { // 몸통 부분의 색 분포(밝기 3단계 × 색 성분), 합 1
  const o = new Float32Array(48); let n = 0; const w = c - a, h = e - b;
  for (let y = Math.round(b + h * 0.18); y < b + h * 0.5; y++) for (let x = Math.round(a + w * 0.28); x < a + w * 0.72; x++) {
    const i = (y * DS + x) * 4, R = im[i], G = im[i + 1], B = im[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = mx < 70 ? 0 : mx < 150 ? 1 : 2; let q;
    if (mx - mn < 0.22 * mx || mx < 40) q = l; else { const d = mx - mn; let H = mx === R ? ((G - B) / d + 6) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; q = 3 + Math.floor(H * 2) % 12 * 3 + l; } o[q]++; n++;
  }
  return Array.from(o, (v) => v / Math.max(1, n));
}

