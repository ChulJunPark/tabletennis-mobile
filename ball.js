// 공 찾기(v0.16): 카메라 흔들림 보정 → 원근에 맞춘 크기의 흰 점 찾기 → 작은 신경망으로 공인지 판별 → 여러 후보 가운데 공의 움직임으로 이어지는 길 고르기.
// 화면(DOM)을 쓰지 않으므로 node에서도 그대로 시험한다.
const hyp = Math.hypot;

/* ---------- 카메라 움직임 ---------- */
/** 작은 흑백 화면(긴 변 640 이하)의 특징점을 기준 화면과 맞춰 '지금 화면 → 첫 화면' 변환을 구한다. M=[a,b,tx,ty]: x'=a*x-b*y+tx, y'=b*x+a*y+ty */
export class CamTrack {
  constructor(w, h) { this.w = w; this.h = h; this.key = null; this.K = [1, 0, 0, 0]; this.cur = [1, 0, 0, 0]; }
  static mul(A, B) { return [A[0] * B[0] - A[1] * B[1], A[1] * B[0] + A[0] * B[1], A[0] * B[2] - A[1] * B[3] + A[2], A[1] * B[2] + A[0] * B[3] + A[3]]; }
  static inv(M) { const d = M[0] ** 2 + M[1] ** 2, a = M[0] / d, b = -M[1] / d; return [a, b, -(a * M[2] - b * M[3]), -(b * M[2] + a * M[3])]; }
  static at(M, x, y) { return [M[0] * x - M[1] * y + M[2], M[1] * x + M[0] * y + M[3]]; }
  half(g, w, h) { const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 2 * y * w + 2 * x; o[y * W + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1] + 2) >> 2; } return { g: o, w: W, h: H }; }
  pyr(g) { const a = { g, w: this.w, h: this.h }, b = this.half(g, a.w, a.h), c = this.half(b.g, b.w, b.h); return [a, b, c]; }
  corners(g) {
    const { w, h } = this, C = [], S = 24; for (let gy = 8; gy < h - S - 6; gy += S) for (let gx = 8; gx < w - S - 6; gx += S) {
      let b = null; for (let y = gy; y < gy + S; y += 3) for (let x = gx; x < gx + S; x += 3) { let xx = 0, yy = 0, xy = 0; for (let v = -3; v <= 3; v += 2) for (let u = -3; u <= 3; u += 2) { const i = (y + v) * w + x + u, dx = g[i + 1] - g[i - 1], dy = g[i + w] - g[i - w]; xx += dx * dx; yy += dy * dy; xy += dx * dy; } const e = (xx + yy) / 2 - Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy); if (!b || e > b.e) b = { e, x, y }; }
      if (b.e > 900) C.push(b); }
    return C.sort((a, b) => b.e - a.e).slice(0, 90);
  }
  lk(A, B, x, y, gx, gy) { // A의 (x,y) 둘레 무늬를 B에서 찾는다
    const R = 5; for (let l = 2; l >= 0; l--) {
      const a = A[l], b = B[l], s = 1 / (1 << l), px = x * s, py = y * s; let qx = gx * s, qy = gy * s; if (px < R + 2 || py < R + 2 || px > a.w - R - 3 || py > a.h - R - 3) { if (l) continue; return null; }
      const sm = (P, u, v) => { const i = u | 0, j = v | 0, f = u - i, k = v - j, o = j * P.w + i; return (P.g[o] * (1 - f) + P.g[o + 1] * f) * (1 - k) + (P.g[o + P.w] * (1 - f) + P.g[o + P.w + 1] * f) * k; };
      const T = [], X = [], Y = []; let xx = 1e-3, yy = 1e-3, xy = 0; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const dx = (sm(a, px + u + 1, py + v) - sm(a, px + u - 1, py + v)) / 2, dy = (sm(a, px + u, py + v + 1) - sm(a, px + u, py + v - 1)) / 2; T.push(sm(a, px + u, py + v)); X.push(dx); Y.push(dy); xx += dx * dx; yy += dy * dy; xy += dx * dy; }
      const D = xx * yy - xy * xy; if (D < 1e3) return null; let er = 0;
      for (let it = 0; it < 6; it++) { if (qx < R + 2 || qy < R + 2 || qx > b.w - R - 3 || qy > b.h - R - 3) return null; let bx = 0, by = 0, n = 0; er = 0; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++, n++) { const d = T[n] - sm(b, qx + u, qy + v); bx += d * X[n]; by += d * Y[n]; er += Math.abs(d); } const ux = (yy * bx - xy * by) / D, uy = (xx * by - xy * bx) / D; qx += ux; qy += uy; if (hyp(ux, uy) < 0.02) break; }
      gx = qx / s; gy = qy / s; if (!l && er / 121 > 14) return null;
    } return [gx, gy];
  }
  fit(P, w = 1.2) { // 가장 많은 점이 따르는 닮음 변환. P: [x,y,x2,y2]
    if (P.length < 6) return null; const two = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], ex = q[2] - p[2], ey = q[3] - p[3], d = dx * dx + dy * dy; if (d < 900) return null; const a = (dx * ex + dy * ey) / d, b = (dx * ey - dy * ex) / d; return [a, b, p[2] - a * p[0] + b * p[1], p[3] - b * p[0] - a * p[1]]; };
    const er = (M, p) => hyp(M[0] * p[0] - M[1] * p[1] + M[2] - p[2], M[1] * p[0] + M[0] * p[1] + M[3] - p[3]); let best = null, seed = 7; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    for (let k = 0; k < 80; k++) { const M = two(P[rnd() * P.length | 0], P[rnd() * P.length | 0]); if (!M || Math.abs(hyp(M[0], M[1]) - 1) > 0.15) continue; let n = 0; for (const p of P) if (er(M, p) < w) n++; if (!best || n > best.n) best = { n, M }; }
    if (!best || best.n < Math.max(6, 0.35 * P.length)) return null; let M = best.M;
    for (let k = 0; k < 2; k++) { const I = P.filter((p) => er(M, p) < w), n = I.length; if (n < 5) break; let mx = 0, my = 0, ux = 0, uy = 0; for (const p of I) { mx += p[0] / n; my += p[1] / n; ux += p[2] / n; uy += p[3] / n; } let d = 0, a = 0, b = 0; for (const p of I) { const x = p[0] - mx, y = p[1] - my, u = p[2] - ux, v = p[3] - uy; d += x * x + y * y; a += x * u + y * v; b += x * v - y * u; } a /= d; b /= d; M = [a, b, ux - a * mx + b * my, uy - b * mx - a * my]; }
    return M;
  }
  /** g: 흑백 작은 화면 → 지금 화면 좌표를 첫 화면 좌표로 옮기는 변환 */
  push(g) {
    const P = this.pyr(g); if (!this.key) { this.key = P; this.C = this.corners(g); this.rel = [1, 0, 0, 0]; return this.cur; }
    const go = (rel) => { const m = []; for (const c of this.C) { const q = CamTrack.at(rel, c.x, c.y), r = this.lk(this.key, P, c.x, c.y, q[0], q[1]); if (r) m.push([c.x, c.y, r[0], r[1]]); } return [m, this.fit(m)]; }; // 기준 → 지금
    let [m, M] = go(this.rel); this.ok = !!M; if (!M) { this.K = this.cur; this.key = P; this.C = this.corners(g); this.rel = [1, 0, 0, 0]; return this.cur; }
    this.rel = M; this.cur = CamTrack.mul(this.K, CamTrack.inv(M)); if (hyp(M[2], M[3]) > 30 || Math.abs(hyp(M[0], M[1]) - 1) > 0.05 || m.length < 0.5 * this.C.length) { this.K = this.cur; this.key = P; this.C = this.corners(g); this.rel = [1, 0, 0, 0]; }
    return this.cur;
  }
}

/* ---------- 공 후보 ---------- */
export const CROP = 24, CH = 5;
export class BallScan {
  /** w,h: 살펴보는 화면 크기, dmin·dmax: 이 화면에서 공의 지름(픽셀) 범위, inside(x,y): 공이 날아다닐 수 있는 자리인지 */
  constructor(w, h, dmin, dmax, inside = null) { this.w = w; this.h = h; this.d0 = Math.max(2, dmin); this.d1 = Math.max(6, dmax); this.buf = []; this.free = []; this.st = new Int32Array(60000); this.out = []; this.inside = inside; this.diff = []; this.dup = 0; }
  reset() { while (this.buf.length) this.free.push(this.buf.shift()); }
  /** rgba 화면, f: 프레임 번호, m: 직전까지의 카메라 이동(이 화면 픽셀, 기준 화면 → 지금) [x,y] */
  push(rgba, f, m = [0, 0], step = 4) {
    const n = this.w * this.h, b = this.free.pop() || { g: new Uint8Array(n), c: new Uint8Array(n * 3) }, { g, c } = b; b.f = f; b.m = m;
    for (let i = 0, j = 0, k = 0; i < n; i++, j += step, k += 3) { const r = rgba[j], q = rgba[j + 1], u = rgba[j + 2]; c[k] = r; c[k + 1] = q; c[k + 2] = u; g[i] = r < q ? (r < u ? r : u) : (q < u ? q : u); }
    const l = this.buf[this.buf.length - 1]; if (l) { let d = 0, big = 0, e = 0; for (let i = 0; i < n; i += 37) { const v = Math.abs(g[i] - l.g[i]); d += v; if (v > 25) big++; e++; } let same = d / e < 0.25; if (!same && d / e < 1) { let k = 0; for (let i = 0; i < n && k < 12; i++) if (Math.abs(g[i] - l.g[i]) > 25) k++; same = k < 12; } // 같은 장면이 두 번 든 영상(편집·프레임 변환): 압축 잡음만 다르고 움직인 것이 없다
      if (same) { this.dup++; this.free.push(b); return null; } this.diff.push([f, big / e]); if (big / e > 0.35) this.reset(); }
    this.buf.push(b); if (this.buf.length < 3) return null; const [p, q, r] = this.buf, o = { f: q.f, c: this.find(p, q, r) }; this.out.push(o); this.free.push(this.buf.shift()); return o;
  }
  find(P, C, Q) {
    const { w, h, st } = this, c = C.g, p = P.g, q = Q.g, m = this.mask ||= new Uint8Array(w * h), on = [], DT = 26, s1 = [Math.round(P.m[0] - C.m[0]), Math.round(P.m[1] - C.m[1])], s2 = [Math.round(Q.m[0] - C.m[0]), Math.round(Q.m[1] - C.m[1])], a = s1[1] * w + s1[0], b = s2[1] * w + s2[0], pad = 2 + Math.max(...[...s1, ...s2].map(Math.abs));
    for (let y = pad; y < h - pad; y++) for (let i = y * w + pad, e = y * w + w - pad; i < e; i++) { const v = c[i]; if (v > 70 && v - p[i + a] > DT && v - q[i + b] > DT) { m[i] = 1; on.push(i); } }
    const out = [], D = this.d1 * 1.5, r = Math.max(1, Math.min(3, Math.round(this.d0 / 5)));
    if (on.length < 0.06 * w * h) for (const i0 of on) {
      if (m[i0] !== 1) continue; let top = 0, n = 0, sx = 0, sy = 0, sv = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, xx = 0, yy = 0, xy = 0; st[top++] = i0; m[i0] = 2;
      while (top) { const i = st[--top], x = i % w, y = (i - x) / w; n++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; sv += c[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let v = -r; v <= r; v++) { const Y = y + v; if (Y < 0 || Y >= h) continue; for (let u = -r; u <= r; u++) { const X = x + u; if (X < 0 || X >= w) continue; const k = Y * w + X; if (m[k] === 1 && top < 59990) { m[k] = 2; st[top++] = k; } } } }
      const cx = sx / n, cy = sy / n, A = xx / n - cx * cx, B = yy / n - cy * cy, K = xy / n - cx * cy, t = Math.sqrt(((A - B) / 2) ** 2 + K * K), L = 4 * Math.sqrt(Math.max(0.08, (A + B) / 2 + t)), S = 4 * Math.sqrt(Math.max(0.08, (A + B) / 2 - t)); // 긴 지름·짧은 지름
      if (n < Math.max(4, 0.3 * this.d0 * this.d0) || S > D || S < 0.35 * this.d0 || L > 6 * D || L > 7 * S + 4 || n / (0.785 * L * S) < 0.55) continue; if (this.inside && !this.inside(cx, cy)) continue;
      out.push({ x: cx, y: cy, L, S, v: sv / n, n, a: 0.5 * Math.atan2(2 * K, A - B) });
    }
    for (const i of on) m[i] = 0; out.sort((u, v) => v.v * Math.sqrt(v.n) / (1 + v.L / v.S * 0.2) - u.v * Math.sqrt(u.n) / (1 + u.L / u.S * 0.2)); if (out.length > 40) out.length = 40;
    for (const o of out) o.crop = this.crop(P, C, Q, o, s1, s2); return out;
  }
  crop(P, C, Q, o, s1, s2) { // 후보 둘레를 24칸으로 줄인 그림: 지금 화면 빨·초·파 + 앞·뒤 화면 밝기
    const N = CROP, sd = Math.max(20, 3.2 * Math.max(o.L, 1.2 * o.S)), k = sd / N, r = new Uint8Array(N * N * CH), { w, h } = this, sub = Math.max(1, Math.min(4, Math.round(k)));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let R = 0, G = 0, B = 0, a = 0, b = 0; for (let v = 0; v < sub; v++) for (let u = 0; u < sub; u++) { const X = Math.round(o.x + ((x + (u + 0.5) / sub) / N - 0.5) * sd), Y = Math.round(o.y + ((y + (v + 0.5) / sub) / N - 0.5) * sd), cl = (q, m) => q < 0 ? 0 : q >= m ? m - 1 : q, i = cl(Y, h) * w + cl(X, w); R += C.c[3 * i]; G += C.c[3 * i + 1]; B += C.c[3 * i + 2]; a += P.g[cl(Y + s1[1], h) * w + cl(X + s1[0], w)]; b += Q.g[cl(Y + s2[1], h) * w + cl(X + s2[0], w)]; } const n = sub * sub, j = y * N + x; r[j] = R / n; r[N * N + j] = G / n; r[2 * N * N + j] = B / n; r[3 * N * N + j] = a / n; r[4 * N * N + j] = b / n; }
    return r;
  }
}
