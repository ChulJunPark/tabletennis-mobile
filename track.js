// 공 추적의 앞부분: 화면 → 흔들림 보정 → 공 후보 → 공 판별 신경망 점수. 뒷부분(역학으로 이어 붙이기)은 brain.js의 ballphys.py가 한다.
// 모든 결과 좌표는 기준 화면(탁구대를 맞춘 장면) 좌표이고, cam에 '그 순간 화면 → 기준 화면' 변환을 함께 남긴다.
import * as E from './engine.js';
import { BallScan, CamTrack, CROP, CH } from './ball.js';
import { ortNow } from './pose.js';

const at = (p) => new URL(p, import.meta.url).href, SW = 640;
let net = null, busy = null;
export const initBall = () => busy ||= (async () => { const O = ortNow(); if (!O) throw new Error('관절 모델을 먼저 준비해야 합니다.'); const r = await fetch(at('./models/ball.onnx')); if (!r.ok) throw new Error('공 판별 파일을 받지 못했습니다(' + r.status + ').'); net = await O.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); })().catch((e) => { busy = null; throw e; });
const mk = (w, h, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true, alpha: false, ...o }); };

export class Cam { // 화면 흔들림. at(t): 그 순간 → 기준
  constructor(W, H, S) { this.W = W; this.H = H; this.S = S; this.sh = Math.round(SW * H / W); this.k = W / SW; this.x = mk(SW, this.sh); this.T = new CamTrack(SW, this.sh); this.log = []; }
  gray(fr) { if (fr.canvas) this.x.drawImage(fr.canvas, 0, 0, SW, this.sh); else fr.draw(this.x, 0, 0, this.W * this.S, this.H * this.S, SW, this.sh); const d = this.x.getImageData(0, 0, SW, this.sh).data, g = new Uint8Array(SW * this.sh); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] + 2 * d[j + 1] + d[j + 2]) >> 2; return g; }
  push(fr, keep = true) { const g = this.g = this.gray(fr), m = this.T.push(g); const M = [m[0], m[1], m[2] * this.k, m[3] * this.k]; this.M = M; if (keep) this.log.push([fr.t, ...M]); return M; }
}
export const camAt = (log, t) => { if (!log?.length) return [1, 0, 0, 0]; let a = 0, b = log.length - 1; while (a < b) { const m = (a + b) >> 1; if (log[m][0] < t - 1e-4) a = m + 1; else b = m; } const q = log[a], p = log[a - 1]; if (!p || q[0] - p[0] > 0.3 || t >= q[0]) return (p && t - p[0] < q[0] - t ? p : q).slice(1); const u = (t - p[0]) / (q[0] - p[0]); return [1, 2, 3, 4].map((i) => p[i] + (q[i] - p[i]) * u); };
export const toRef = (M, x, y) => CamTrack.at(M, x, y), toView = (M, x, y) => CamTrack.at(CamTrack.inv(M), x, y);

export class BallPipe {
  constructor(cal, W, H, S, fps) {
    const dia = []; for (const x of [-1.5, 0, 1.37, 2.74, 4.2]) for (const y of [-0.3, 1.8]) for (const z of [0, 0.6]) { const p = E.project(cal.P, [x, y, z]); if (p[2] > 0.5 && p[0] > -100 && p[0] < W + 100 && p[1] > -100 && p[1] < H + 100) dia.push(cal.f * 0.04 / p[2]); }
    let d0 = Math.min(...dia), d1 = Math.max(...dia); if (!dia.length) d0 = d1 = 10 * W / 1280;
    const R = E.ballRoi(cal), px = 0.06 * W, py = 0.06 * H, x0 = Math.max(0, R.x - px), y0 = Math.max(0, R.y - py); this.roi = { x: x0, y: y0, w: Math.min(W, R.x + R.w + px) - x0, h: Math.min(H, R.y + R.h + py) - y0 };
    // 공이 충분히 크면 화면을 줄여 빠르게, 작으면 원본 크기 그대로 본다
    const full = Math.min(1, Math.sqrt(2.1e6 / (this.roi.w * this.roi.h))); this.q = Math.min(full, Math.max(0.35, Math.min(1, 7 / d0))); const w = Math.round(this.roi.w * this.q), h = Math.round(this.roi.h * this.q);
    this.W = W; this.H = H; this.S = S; this.fps = fps; this.x = mk(w, h); this.scan = new BallScan(w, h, d0 * 0.7 * this.q, d1 * 1.1 * this.q); this.out = []; this.wait = []; this.nq = 0; this.Ms = new Map(); this.info = { d0, d1, q: this.q, w, h };
  }
  reset() { this.scan.reset(); }
  async push(fr, M) {
    const { roi: r, x, S, q } = this, w = x.canvas.width, h = x.canvas.height, f = Math.round(fr.t * this.fps * 1000) / 1000; fr.draw(x, r.x * S, r.y * S, r.w * S, r.h * S, w, h);
    const e = CamTrack.at(CamTrack.inv(M), this.W / 2, this.H / 2), o = this.scan.push(x.getImageData(0, 0, w, h).data, f, [(e[0] - this.W / 2) * q, (e[1] - this.H / 2) * q], 4); this.scan.out.length = 0; this.Ms.set(f, M);
    if (o) { const m = this.Ms.get(o.f), z = o.c.map((c) => { const p = CamTrack.at(m, c.x / q + r.x, c.y / q + r.y); return { p: [p[0], p[1], 0, c.S / q], crop: c.crop }; }); this.out.push([o.f, z]); this.wait.push(...z); this.last = z; for (const k of this.Ms.keys()) if (k < o.f) this.Ms.delete(k); if (this.wait.length >= 160) await this.flush(); }
  }
  async flush() {
    const Z = this.wait; if (!Z.length) return; this.wait = []; const n = CH * CROP * CROP, a = new Float32Array(Z.length * n); Z.forEach((z, i) => { a.set(z.crop, i * n); z.crop = null; });
    const O = ortNow(), r = await net.run({ x: new O.Tensor('float32', a, [Z.length, CH, CROP, CROP]) }), s = r.s.data; Z.forEach((z, i) => { z.p[2] = s[i]; }); r.s.dispose?.();
  }
  /** ballphys가 읽는 꼴: [[프레임, [[x, y, 점수, 지름]…]]…] */
  async frames() { await this.flush(); const c = (v) => Math.round(v * 100) / 100; return this.out.map(([f, z]) => [f, z.filter((q) => q.p[2] > 0.1).map((q) => [c(q.p[0]), c(q.p[1]), Math.round(q.p[2] * 1000) / 1000, c(q.p[3])])]); }
  /** 실제로 새 장면이 몇 프레임마다 나오는지(같은 장면이 두 번씩 든 60프레임 파일은 2). 프레임 번호를 그 간격으로 다시 매기고 간격을 돌려준다 */
  regrid() { const g = []; for (let i = 1; i < this.out.length; i++) g.push(this.out[i][0] - this.out[i - 1][0]); g.sort((a, b) => a - b); const k = Math.round(g[g.length >> 1] || 1); if (k < 2 || k > 4) return 1; for (const o of this.out) o[0] /= k; for (const d of this.scan.diff) d[0] /= k; return k; }
  jumped() { const D = this.scan.diff, n = D.length; if (n < 2 || this.jn === n) return false; this.jn = n; const v = D[n - 1][1]; if (v < 0.055) return false; let m = 0; for (let j = Math.max(0, n - 9); j < n - 1; j++) m = Math.max(m, D[j][1]); return v > 0.35 || v > 3 * m; } // 방금 화면이 끊겼는지
  cuts() { // 화면이 끊긴 곳: 크게 바뀌거나, 같은 각도끼리 이어 붙여 앞뒤 8장면보다 3배 넘게 튄 곳(WTT 하이라이트 19/20, 탁구장 영상은 잘못 잡은 것 0)
    const D = this.scan.diff, o = []; for (let i = 1; i < D.length; i++) { const v = D[i][1]; if (v < 0.055) continue; if (v <= 0.35) { let m = 0; for (let j = Math.max(0, i - 8); j <= Math.min(D.length - 1, i + 8); j++) if (j !== i) m = Math.max(m, D[j][1]); if (v <= 3 * m) continue; } if (!(o.length && D[i][0] - o[o.length - 1] < 5)) o.push(D[i][0] - 0.5); } return o; }
}

/** 탁구대에 가려진 관절 가리기: 탁구대 옆·아래 자리에 있는 관절인데 그 자리 화면이 '사람 없는 배경'과 똑같으면 실제로는 안 보이는 관절이다. */
export class Hide {
  constructor(cal, cam, box) { this.cam = cam; this.bg = []; this.jo = []; this.poly = cal ? hull([[0, 0], [E.TL, 0], [E.TL, E.TW], [0, E.TW]].flatMap(([x, y]) => [0.03, -0.76].map((z) => E.project(cal.P, [x, y, z]).slice(0, 2)))) : null; this.n = -9; }
  back(t) { if (t - this.n < 0.4) return; this.n = t; const c = this.cam; this.bg.push({ g: c.g, M: c.M }); if (this.bg.length > 72) { this.bg = this.bg.filter((_, i) => i % 2 === 0); } } // 고르게 솎는다
  patch(g, x, y) { const c = this.cam, R = 3, o = []; const X = Math.round(x / c.k), Y = Math.round(y / c.k); if (X < R || Y < R || X >= SW - R || Y >= c.sh - R) return null; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) o.push(g[(Y + v) * SW + X + u]); return o; }
  see(q) { if (!this.poly) return; const c = this.cam; for (const j of LOW) { const p = q.k[j]; if (!p || p[2] < 0.2) continue; const r = CamTrack.at(c.M, p[0], p[1]); if (!inside(this.poly, r)) continue; const a = this.patch(c.g, p[0], p[1]); if (a) this.jo.push({ q, j, r, a }); } }
  /** 끝난 뒤 한 번에 판정. 가려진 관절의 믿음을 낮춘다 */
  finish() {
    let n = 0; const memo = new Map(); if (this.bg.length < 6) return 0; for (const o of this.jo) {
      const key = Math.round(o.r[0] / 2 / this.cam.k) + ',' + Math.round(o.r[1] / 2 / this.cam.k); let b = memo.get(key);
      if (!b) { const P = this.bg.map((z) => { const v = CamTrack.at(CamTrack.inv(z.M), ...o.r); return this.patch(z.g, ...v); }).filter(Boolean); b = P.length > 5 ? P[0].map((_, i) => { const s = P.map((p) => p[i]).sort((x, y) => x - y); return s[s.length >> 1]; }) : null; memo.set(key, b || 0); }
      if (!b) continue; const mb = avg(b), ma = avg(o.a), d = o.a.reduce((s, v, i) => s + Math.abs((v - ma) - (b[i] - mb)), 0) / b.length + 0.6 * Math.abs(ma - mb); if (d < 11) { o.q.k[o.j] = [o.q.k[o.j][0], o.q.k[o.j][1], 0.08]; (o.q.hid ||= new Set()).add(o.j); n++; }
    } this.jo = []; this.bg = []; return n;
  }
}
const LOW = [23, 24, 25, 26, 27, 28, 29, 30, 31, 32], avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
function hull(p) { p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = (s) => { const o = []; for (const q of s) { while (o.length > 1 && c(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return [...h(p), ...h(p.reverse())]; }
function inside(P, [x, y]) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
