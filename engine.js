// 탁구 간단 분석 계산부. 화면(DOM)을 쓰지 않으므로 node에서도 그대로 시험할 수 있다.
// PC 프로그램(ttanalyzer: calib·detect·track·events·pipeline·players)의 계산 방식을 웹용으로 옮긴 것이다.
export const TL = 2.74, TW = 1.525, NET = 0.1525, BR = 0.02;
const TABLE_H = 0.76, ANKLE_H = 0.08, G = 9.81, KD = 0.13;

/* ---------- 작은 수학 도구 ---------- */
const hyp = Math.hypot;
export const median = (a) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); const n = b.length; return n ? (n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2) : NaN; };
export const quantile = (a, q) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); if (!b.length) return NaN; const p = (b.length - 1) * q, i = Math.floor(p); return b[i] + (b[Math.min(i + 1, b.length - 1)] - b[i]) * (p - i); };
const mean = (a) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN;

function solve(A, b) { // 가우스 소거
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    if (Math.abs(M[p][i]) < 1e-14) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = i + 1; k < n; k++) { const c = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= c * M[i][j]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
  return x;
}
function inv3(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
  return [A / D, (c * h - b * i) / D, (b * f - c * e) / D, B / D, (a * i - c * g) / D, (c * d - a * f) / D, C / D, (b * g - a * h) / D, (a * e - b * d) / D];
}
const mv3 = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
function rodrigues(r) {
  const th = hyp(...r); if (th < 1e-9) return [1, -r[2], r[1], r[2], 1, -r[0], -r[1], r[0], 1];
  const [x, y, z] = r.map((v) => v / th), c = Math.cos(th), s = Math.sin(th), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}
function invRodrigues(R) {
  const tr = R[0] + R[4] + R[8], c = Math.max(-1, Math.min(1, (tr - 1) / 2)), th = Math.acos(c);
  if (th < 1e-7) return [0, 0, 0];
  if (Math.PI - th < 1e-4) { // 180도 근처
    const d = [R[0], R[4], R[8]], k = d.indexOf(Math.max(...d)), v = [0, 0, 0];
    v[k] = Math.sqrt(Math.max(0, (d[k] + 1) / 2));
    for (let j = 0; j < 3; j++) if (j !== k) v[j] = (R[k * 3 + j] + R[j * 3 + k]) / (4 * v[k]);
    return v.map((q) => q * th);
  }
  const s = th / (2 * Math.sin(th)); return [(R[7] - R[5]) * s, (R[2] - R[6]) * s, (R[3] - R[1]) * s];
}
/** 작은 문제용 비선형 최소제곱(LM). res(p) → 배열 */
function lm(res, p0, { iters = 40, eps = 1e-5, robust = 0 } = {}) {
  let p = p0.slice(), lam = 1e-2;
  const w = (r) => robust ? 1 / Math.sqrt(Math.sqrt(1 + (r / robust) ** 2)) : 1;
  const cost = (r) => robust ? r.reduce((s, v) => s + 2 * robust * robust * (Math.sqrt(1 + (v / robust) ** 2) - 1), 0) : r.reduce((s, v) => s + v * v, 0);
  let r = res(p), c = cost(r);
  for (let it = 0; it < iters; it++) {
    const n = p.length, J = [];
    for (let j = 0; j < n; j++) { const q = p.slice(), h = eps * Math.max(1, Math.abs(q[j])); q[j] += h; const r2 = res(q); J.push(r2.map((v, i) => (v - r[i]) / h)); }
    const A = [], g = [];
    const W = r.map((v) => w(v) ** 2);
    for (let a = 0; a < n; a++) { A.push([]); let s = 0; for (let i = 0; i < r.length; i++) s -= W[i] * J[a][i] * r[i]; g.push(s); for (let b = 0; b < n; b++) { let t = 0; for (let i = 0; i < r.length; i++) t += W[i] * J[a][i] * J[b][i]; A[a].push(t); } }
    let ok = false;
    for (let k = 0; k < 8; k++) {
      const d = solve(A.map((row, i) => row.map((v, j) => i === j ? v * (1 + lam) + 1e-12 : v)), g);
      if (!d) { lam *= 5; continue; }
      const q = p.map((v, i) => v + d[i]), r2 = res(q), c2 = cost(r2);
      if (Number.isFinite(c2) && c2 < c) { const gain = (c - c2) / (c + 1e-12); p = q; r = r2; c = c2; lam = Math.max(1e-7, lam / 4); ok = gain > 1e-7; break; }
      lam *= 5;
    }
    if (!ok) break;
  }
  return { p, r, cost: c };
}

/* ---------- 카메라 보정 ---------- */
const WORLD = [[0, 0, 0], [0, TW, 0], [TL, TW, 0], [TL, 0, 0]];
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) { const [X, Y] = src[i], [u, v] = dst[i]; A.push([X, Y, 1, 0, 0, 0, -u * X, -u * Y]); b.push(u); A.push([0, 0, 0, X, Y, 1, -v * X, -v * Y]); b.push(v); }
  const h = solve(A, b); return h ? [...h, 1] : null;
}
export function project(P, X) {
  const [x, y, z] = X, w = P[8] * x + P[9] * y + P[10] * z + P[11];
  return [(P[0] * x + P[1] * y + P[2] * z + P[3]) / w, (P[4] * x + P[5] * y + P[6] * z + P[7]) / w, w];
}
function camP(q, cx, cy) { // q = [r3, t3, ln f]
  const R = rodrigues(q.slice(0, 3)), f = Math.exp(q[6]), t = q.slice(3, 6), P = [];
  for (let j = 0; j < 4; j++) { const c = j < 3 ? [R[j], R[3 + j], R[6 + j]] : t; P[j] = f * c[0] + cx * c[2]; P[4 + j] = f * c[1] + cy * c[2]; P[8 + j] = c[2]; }
  return { P, R, t, f };
}
// 휴대폰 렌즈: 0.5배·1배·2배·4~5배에서 초점거리/긴 변. 모서리만으로는 원근이 모호할 때 이 값들 쪽으로 당긴다(중계 화면처럼 다른 렌즈면 넓게 허용).
const LENS = [0.4, 0.76, 1.52, 3.2].map(Math.log);
const lens = (l) => { const n = Math.min(...LENS.map((m) => Math.abs(l - m))) / 0.1, w = (l - Math.log(1.15)) / 0.6; return [Math.min(n, Math.hypot(1.2, 0.6 * w)), 0.5 * w]; };
/** corners: [왼쪽 끝-앞, 왼쪽 끝-뒤, 오른쪽 끝-뒤, 오른쪽 끝-앞]. net: 네트 윗선 양 끝을 직접 맞췄을 때 [{side:0|1, x, y}] */
export function calibrate(corners, W, H, net = [], seen = null, lock = 0) { // lock: 초점거리를 이 값(긴 변 대비) 가까이로 묶는다
  // seen: 모서리 대신 실제로 찍은 점 [[세계 좌표], [화면 좌표]]
  const cx = W / 2, cy = H / 2, h = homography(WORLD, corners);
  if (!h) return null;
  const col = (j) => [h[j] - cx * h[6 + j], h[3 + j] - cy * h[6 + j], h[6 + j]];
  const h1 = col(0), h2 = col(1), h3 = col(2), cand = [];
  const a = -(h1[0] * h2[0] + h1[1] * h2[1]) / (h1[2] * h2[2]), b = ((h1[0] ** 2 + h1[1] ** 2) - (h2[0] ** 2 + h2[1] ** 2)) / (h2[2] ** 2 - h1[2] ** 2);
  for (const v of [a, b]) if (Number.isFinite(v) && v > 0) cand.push(Math.sqrt(v));
  const D = Math.max(W, H), f0 = 1.15 * D; // 휴대폰 1배(약 0.75배)~중계 망원(3배) 사이의 가운데값
  const obs = (seen ? seen.map(([X, c]) => [X, c, 1]) : corners.map((c, i) => [WORLD[i], c, 1])).concat(net.map((n) => [[TL / 2, n.side ? TW + NET : -NET, NET], [n.x, n.y], 1]));
  const sig = 1.5 * D / 1920;
  let best = null;
  for (const f of [...cand, 0.4 * D, 0.75 * D, 1.15 * D, 1.8 * D, 2.8 * D]) {
    if (!(f > 0.3 * D && f < 6 * D)) continue;
    const k = [[h1[0] / f, h1[1] / f, h1[2]], [h2[0] / f, h2[1] / f, h2[2]], [h3[0] / f, h3[1] / f, h3[2]]];
    let l = 2 / (hyp(...k[0]) + hyp(...k[1])); if (k[2][2] * l < 0) l = -l;
    let r1 = k[0].map((v) => v * l), r2 = k[1].map((v) => v * l); const t = k[2].map((v) => v * l);
    const n1 = hyp(...r1); r1 = r1.map((v) => v / n1); const d = r1[0] * r2[0] + r1[1] * r2[1] + r1[2] * r2[2]; r2 = r2.map((v, i) => v - d * r1[i]); const n2 = hyp(...r2); r2 = r2.map((v) => v / n2);
    const r3 = [r1[1] * r2[2] - r1[2] * r2[1], r1[2] * r2[0] - r1[0] * r2[2], r1[0] * r2[1] - r1[1] * r2[0]];
    const R = [r1[0], r2[0], r3[0], r1[1], r2[1], r3[1], r1[2], r2[2], r3[2]];
    const s = lm((q) => {
      const { P } = camP(q, cx, cy), o = [];
      for (const [X, u, w] of obs) { const p = project(P, X); o.push((p[0] - u[0]) / sig * w, (p[1] - u[1]) / sig * w); }
      if (lock) o.push((q[6] - Math.log(D * lock)) / 0.02); else o.push(...lens(q[6] - Math.log(D))); return o;
    }, [...invRodrigues(R), ...t, Math.log(f)], { iters: 60 });
    const c = camP(s.p, cx, cy), ok = WORLD.every((X) => project(c.P, X)[2] > 0);
    if (ok && (!best || s.cost < best.cost)) best = { ...c, cost: s.cost };
  }
  if (!best) return null;
  const { P, R, t, f } = best;
  const cam = [0, 1, 2].map((j) => -(R[j] * t[0] + R[3 + j] * t[1] + R[6 + j] * t[2]));
  const err = Math.max(...(seen || corners.map((c, i) => [WORLD[i], c])).map(([X, c]) => { const p = project(P, X); return hyp(p[0] - c[0], p[1] - c[1]); }));
  if (seen) corners = WORLD.map((X) => project(P, X).slice(0, 2));
  return { P, R, t, f, cam, W, H, err, cost: best.cost, corners };
}
/** 손으로 놓은 탁구대를 화면 속 흰 선에 맞춘다. 탁구대 전체를 한 덩어리로 움직이므로 모서리나 변 일부가 사람에게 가려도 된다.
 *  im: {data(rgba), width, height} → {cal, corners, seen(0~1), moved} 또는 null(선이 충분히 안 보임) */
export function snapCal(im, cal0, reach = 0.03) { // im이 배열이면 [{im, M}] 여러 장면을 함께 본다(M: 그 장면 → 기준 화면)
  const IM = (Array.isArray(im) ? im : [{ im, M: [1, 0, 0, 0] }]).map(({ im, M }) => { const q = M[0] ** 2 + M[1] ** 2; return { d: im.data, A: M[0] / q, B: M[1] / q, x: M[2], y: M[3] }; }), { width: W, height: H } = Array.isArray(im) ? im[0].im : im; let d, V;
  const cx = W / 2, cy = H / 2, D = Math.max(W, H), at = (u, v) => { u -= V.x; v -= V.y; const x = Math.round(V.A * u + V.B * v), y = Math.round(V.A * v - V.B * u); return x < 0 || y < 0 || x >= W || y >= H ? -1 : (y * W + x) * 4; };
  const col = (P) => { const o = []; for (let a = 0.08; a < 0.95; a += 0.045) for (let b = 0.1; b < 0.95; b += 0.09) { const p = project(P, [a * TL, b * TW, 0]), i = at(p[0], p[1]); if (i >= 0) o.push([d[i], d[i + 1], d[i + 2]]); } return o; };
  const med3 = (C) => { let m = [0, 1, 2].map((k) => median(C.map((c) => c[k]))); for (let r = 0; r < 3; r++) { const I = C.filter((c) => hyp(...c.map((v, k) => v - m[k])) < 60); if (I.length < 12) break; m = [0, 1, 2].map((k) => median(I.map((c) => c[k]))); } return m; };
  const LN = [[[0, 0.01], [TL, 0.01], 1], [[0, TW - 0.01], [TL, TW - 0.01], 1], [[0.01, 0], [0.01, TW], 1], [[TL - 0.01, 0], [TL - 0.01, TW], 1], [[0, TW / 2], [TL, TW / 2], 0.5]];
  let q = [...invRodrigues(cal0.R), ...cal0.t, Math.log(cal0.f)], seen = 0, sides = [];
  const TC = IM.map((v) => { V = v; d = v.d; return med3(col(cal0.P)); }); let T0;
  for (const R of [reach * D, reach * D * 0.6, reach * D * 0.3, reach * D * 0.15, 5 * D / 1280, 4 * D / 1280]) {
    const { P } = camP(q, cx, cy), ob = []; const cnt = LN.map(() => 0), N = 44;
    IM.forEach((v, vi) => { V = v; d = v.d; T0 = TC[vi]; LN.forEach(([a, b, wt], li) => { for (let k = 0; k <= N; k++) {
      const u = k / N, X = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0], p = project(P, X), e = project(P, [X[0] + (b[0] - a[0]) * 0.01, X[1] + (b[1] - a[1]) * 0.01, 0]); if (!(p[2] > 0.1)) continue;
      const l = hyp(e[0] - p[0], e[1] - p[1]) || 1; let n = [-(e[1] - p[1]) / l, (e[0] - p[0]) / l]; const c = project(P, [TL / 2, TW / 2, 0]); if (li < 4 && n[0] * (c[0] - p[0]) + n[1] * (c[1] - p[1]) < 0) n = [-n[0], -n[1]]; // 탁구대 안쪽
      const g = Math.max(2, Math.min(9, (li < 4 ? 0.02 : 0.006) * hyp(P[0] * n[0] + P[4] * n[1], P[1] * n[0] + P[5] * n[1]) / p[2] * 0.75 + 1.5)); let m = null;
      for (let s = -R; s <= R; s += 0.5) { const o = at(p[0] + n[0] * s, p[1] + n[1] * s), i1 = at(p[0] + n[0] * (s + g), p[1] + n[1] * (s + g)), i2 = at(p[0] + n[0] * (s + 1.7 * g), p[1] + n[1] * (s + 1.7 * g)), o1 = at(p[0] + n[0] * (s - g), p[1] + n[1] * (s - g)); if (o < 0 || i1 < 0 || i2 < 0 || o1 < 0) continue;
        const near = (i) => hyp(d[i] - T0[0], d[i + 1] - T0[1], d[i + 2] - T0[2]); if (near(i1) > 75 || near(i2) > 75 || (li === 4 && near(o1) > 75)) continue; // 안쪽은 탁구대 색
        const w = Math.min(d[o], d[o + 1], d[o + 2]), v = w - Math.min(d[i1], d[i1 + 1], d[i1 + 2]), z = w - Math.min(d[o1], d[o1 + 1], d[o1 + 2]); if (v < 24 || z < (li < 4 ? 4 : 18)) continue; const sc = Math.min(v, 90) * (z > 20 ? 1 : 0.6) * Math.exp(-((s / R) ** 2) * 0.7); if (!m || sc > m.sc) m = { sc, s }; }
      if (m) { ob.push({ X, n, c: n[0] * (p[0] + n[0] * m.s) + n[1] * (p[1] + n[1] * m.s), w: wt }); cnt[li]++; } } }); });
    sides = cnt.map((c) => c / (N + 1) / IM.length); seen = ob.length / (5 * (N + 1)) / IM.length; if (ob.length < 45 * Math.sqrt(IM.length) || sides.slice(0, 4).filter((v) => v > 0.12).length < 3) return null;
    const sig = Math.max(1, R / 12), anch = (R > 0.012 * D ? 0.02 : 0.004) * Math.sqrt(IM.length), w0 = WORLD.map((X) => project(P, X));
    for (let it = 0; it < 3; it++) { const cur = camP(q, cx, cy).P, W2 = ob.map((o) => { const p = project(cur, o.X), e = (o.n[0] * p[0] + o.n[1] * p[1] - o.c) / (2.2 * sig); return o.w / (1 + e * e); });
      q = lm((z) => { const c = camP(z, cx, cy).P, r = ob.map((o, i) => { const p = project(c, o.X); return (o.n[0] * p[0] + o.n[1] * p[1] - o.c) / sig * W2[i]; }); WORLD.forEach((X, i) => { const p = project(c, X); r.push((p[0] - w0[i][0]) * anch, (p[1] - w0[i][1]) * anch); }); r.push(...lens(z[6] - Math.log(D)).map((v) => v * 1.5 * Math.sqrt(IM.length))); return r; }, q, { iters: 12 }).p; }
  }
  const { P, R, t, f } = camP(q, cx, cy), cam = [0, 1, 2].map((j) => -(R[j] * t[0] + R[3 + j] * t[1] + R[6 + j] * t[2])), corners = WORLD.map((X) => project(P, X).slice(0, 2)), moved = Math.max(...corners.map((c, i) => hyp(c[0] - cal0.corners[i][0], c[1] - cal0.corners[i][1])));
  if (!(cam[2] > 0.05) || moved > 3.2 * reach * D || !(f > 0.25 * D && f < 8 * D)) return null; return { cal: { P, R, t, f, cam, W, H, err: 0, cost: 0, corners }, corners, seen, sides, moved };
}
/** 렌즈 배율을 바꿔 가며 여러 번 맞춰 흰 선이 가장 많이 겹치는 답을 고른다 */
export function snapBest(im, corners, reach) {
  let best = null; const z = Array.isArray(im) ? im[0].im : im; for (const L of [0, 0.4, 0.76, 1.1, 1.52, 3.2]) { const c = calibrate(corners, z.width, z.height, [], null, L); if (!c || !(c.cam[2] > 0)) continue; c.corners = WORLD.map((X) => project(c.P, X).slice(0, 2)); const s = snapCal(im, c, reach); if (s && (!best || s.seen > best.seen + 0.01)) best = s; }
  if (best) best.moved = Math.max(...best.corners.map((c, i) => hyp(c[0] - corners[i][0], c[1] - corners[i][1]))); return best;
}
export function toPlane(cal, u, v, z = 0) {
  const P = cal.P, m = inv3([P[0], P[1], P[2] * z + P[3], P[4], P[5], P[6] * z + P[7], P[8], P[9], P[10] * z + P[11]]), q = mv3(m, [u, v, 1]);
  return [q[0] / q[2], q[1] / q[2]];
}
function toVertical(cal, u, v, x0) {
  const d = [(u - cal.W / 2) / cal.f, (v - cal.H / 2) / cal.f, 1], R = cal.R;
  const w = [0, 1, 2].map((j) => R[j] * d[0] + R[3 + j] * d[1] + R[6 + j] * d[2]);
  if (Math.abs(w[0]) < 1e-9) return null;
  const s = (x0 - cal.cam[0]) / w[0]; if (s <= 0) return null;
  return [cal.cam[1] + s * w[1], cal.cam[2] + s * w[2], s * hyp(...w)];
}
/** 아무 순서로 찍은 네 점을 정리한다. turn=1이면 긴 변·짧은 변을 바꾼다. */
export function orderCorners(pts, W, H, turn = null) {
  const cx = mean(pts.map((p) => p[0])), cy = mean(pts.map((p) => p[1]));
  const q = pts.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const make = (h) => {
    let A = [h[0], h[1]], B = [h[3], h[2]];
    const dx = (B[0][0] + B[1][0] - A[0][0] - A[1][0]) / 2, dy = (B[0][1] + B[1][1] - A[0][1] - A[1][1]) / 2;
    const side = Math.abs(dx) >= Math.abs(dy);
    if (side ? dx < 0 : dy < 0) [A, B] = [B, A];
    let c = [A[0], A[1], B[1], B[0]], cal = calibrate(c, W, H);
    if (!cal || cal.cam[2] < 0) { c = [A[1], A[0], B[0], B[1]]; const k2 = calibrate(c, W, H); if (k2 && k2.cam[2] > 0) cal = k2; }
    return { corners: c, cal, names: side ? { L: '왼쪽 선수', R: '오른쪽 선수' } : { L: '먼 쪽 선수', R: '가까운 쪽 선수' } };
  };
  const hs = [make(q), make([q[3], q[0], q[1], q[2]])].map((h, i) => ({ ...h, i }));
  hs.sort((a, b) => (a.cal ? a.cal.cost : 1e9) - (b.cal ? b.cal.cost : 1e9));
  return turn ? hs[1] : hs[0];
}
/** 탁구대가 화면에서 잘렸을 때: 네트가 탁구대 옆면과 만나는 두 점(p0, p1)과 보이는 쪽 끝 모서리 두 점(p2, p3)으로 계산한다. */
export function orderHalf(p, W, H, net = []) {
  const h = homography([[0, 0], [0, 1], [1, 1], [1, 0]], p); if (!h) return null;
  const at = (x, y) => { const w = h[6] * x + h[7] * y + h[8]; return w > 0.05 ? [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w] : null; }, e0 = at(-1, 0), e1 = at(-1, 1); if (!e0 || !e1) return null;
  const dx = p[2][0] + p[3][0] - e0[0] - e1[0], dy = p[2][1] + p[3][1] - e0[1] - e1[1], side = Math.abs(dx) >= Math.abs(dy), right = side ? dx > 0 : dy > 0;
  let best = null; for (const f of [0, 1]) { // 앞뒤 두 가지 가운데 카메라가 탁구대 위에 있는 쪽
    const [ea, eb, qa, qb, na, nb] = f ? [e1, e0, p[2], p[3], p[1], p[0]] : [e0, e1, p[3], p[2], p[0], p[1]]; // a: 폭 0쪽, b: 폭 1.525쪽
    const c = right ? [ea, eb, qb, qa] : [qa, qb, eb, ea], X = right ? TL : 0, seen = [[[X, 0, 0], qa], [[X, TW, 0], qb], [[TL / 2, 0, 0], na], [[TL / 2, TW, 0], nb]], cal = calibrate(c, W, H, net, seen);
    if (cal && cal.cam[2] > 0 && (!best || cal.cost < best.cal.cost)) best = { corners: cal.corners, cal };
  }
  const len = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
  return best && { ...best, scale: Math.max(0.4, Math.min(3, (len(p[0], p[3]) + len(p[1], p[2])) / 645)), end: right ? 'R' : 'L', names: side ? { L: '왼쪽 선수', R: '오른쪽 선수' } : { L: '먼 쪽 선수', R: '가까운 쪽 선수' } };
}
/** 사람 상자가 탁구대 어느 쪽에 있는지: 0(왼쪽 끝)~1(오른쪽 끝) */
export function alongTable(cal, b) {
  const a = project(cal.P, [0, TW / 2, 0]), c = project(cal.P, [TL, TW / 2, 0]), dx = c[0] - a[0], dy = c[1] - a[1], x = b.x + b.w / 2, y = Math.abs(dx) >= Math.abs(dy) ? (a[1] + c[1]) / 2 : b.y + b.h;
  return ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy);
}
export function guideLines(cal) {
  const p = (...a) => a.map((X) => project(cal.P, X).slice(0, 2));
  return { table: p(...WORLD), mid: p([0, TW / 2, 0], [TL, TW / 2, 0]), net: p([TL / 2, -NET, 0], [TL / 2, -NET, NET], [TL / 2, TW + NET, NET], [TL / 2, TW + NET, 0]) };
}
function boxOf(cal, xs, ys, zs, pad = 0) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const x of xs) for (const y of ys) for (const z of zs) { const p = project(cal.P, [x, y, z]); if (!(p[2] > 0.3)) continue; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad)); x1 = Math.min(cal.W, Math.ceil(x1 + pad)); y1 = Math.min(cal.H, Math.ceil(y1 + pad));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/** 영상 속 탁구대 크기에 맞춘 배율(긴 변 645픽셀 = 1). 공 크기·속도 기준값에 곱한다. */
export const scaleOf = (c) => Math.max(0.4, Math.min(3, hyp(c[3][0] - c[0][0], c[3][1] - c[0][1]) / 645));
// 카메라 뒤로 가는 점이 있어도 앞쪽 끝까지 들어가게 촘촘히 본다
export function ballRoi(cal) { const xs = Array.from({ length: 28 }, (_, i) => -2 + i * (TL + 4) / 27), b = boxOf(cal, xs, [-0.8, TW + 0.8], [-0.3, 1.2]); return b.w < 200 || b.h < 150 ? { x: 0, y: 0, w: cal.W, h: cal.H } : b; }
export function playerZone(cal, side) {
  const b = boxOf(cal, side === 'L' ? [-1.9, 0] : [TL, TL + 1.9], [-0.5, TW + 0.5], [-TABLE_H, 1.15]);
  return b.w < 40 || b.h < 40 ? null : b;
}

/* ---------- 공 후보(3프레임 비교) ---------- */
export class BallFinder {
  constructor(w, h, scale) { this.w = w; this.h = h; this.s = scale; this.buf = []; this.free = []; this.stack = new Int32Array(8192); this.res = []; this.weak = []; this.diff = []; this.dup = 0; }
  reset() { while (this.buf.length) this.free.push(this.buf.shift().g); }
  /** rgba: ImageData.data, f: 프레임 번호(소수 가능) */
  push(rgba, f) {
    const n = this.w * this.h, g = this.free.pop() || new Uint8Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
    this.pushLuma(g, f);
  }
  pushLuma(g, f) {
    const last = this.buf[this.buf.length - 1];
    if (last) { // 똑같은 프레임(중복)과 장면 바뀜 확인: 띄엄띄엄 견준다
      let d = 0, big = 0, c = 0; const n = g.length, a = last.g;
      for (let i = 0; i < n; i += 37) { const v = Math.abs(g[i] - a[i]); d += v; if (v > 25) big++; c++; }
      if (d / c < 0.35) { this.dup++; this.free.push(g); return; }
      this.diff.push([f, big / c]); if (big / c > 0.3) this.reset();
    }
    this.buf.push({ f, g });
    const b = this.buf, n = b.length;
    if (n >= 3) this.res.push([b[n - 2].f, this.find(b[n - 3].g, b[n - 2].g, b[n - 1].g)]);
    if (n === 5) { this.weak.push([b[2].f, this.find(b[0].g, b[2].g, b[4].g, true)]); this.free.push(b.shift().g); } // 희미한 후보: 나중에 궤적이 지나갈 자리에서만 쓴다
  }
  /** 이어 붙인 자리: 달라진 화소 비율이 앞뒤보다 갑자기 커진 곳 */
  sceneCuts() {
    const d = this.diff, out = [];
    for (let i = 0; i < d.length; i++) {
      if (d[i][1] < 0.05) continue; const nb = []; for (let j = Math.max(0, i - 10); j < Math.min(d.length, i + 11); j++) if (j !== i) nb.push(d[j][1]);
      if (d[i][1] >= 6 * Math.max(0.004, median(nb))) out.push(d[i][0]);
    }
    return out;
  }
  find(p, c, q, weak = false) {
    const w = this.w, h = this.h, m = this.mask || (this.mask = new Uint8Array(w * h)), on = [];
    const DT = weak ? 14 : 22, BT = weak ? 115 : 150;
    for (let i = 0, n = w * h; i < n; i++) { const v = c[i]; if (v > BT && v - p[i] > DT && v - q[i] > DT) { m[i] = 1; on.push(i); } }
    const s2 = this.s * this.s, amin = weak ? Math.max(2, 2 * s2) : Math.max(3, 5 * s2), amax = (weak ? 260 : 400) * s2, lim = (weak ? 40 : 60) * this.s, out = [];
    if (on.length < 60000) for (const i0 of on) {
      if (m[i0] !== 1) continue;
      let top = 0, area = 0, sx = 0, sy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; const st = this.stack;
      st[top++] = i0; m[i0] = 2;
      while (top) {
        const i = st[--top], x = i % w, y = (i - x) / w; area++; sx += x; sy += y;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -2; dy <= 2; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -2; dx <= 2; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const k = yy * w + xx; if (m[k] === 1 && top < 8190) { m[k] = 2; st[top++] = k; } } }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      const long = Math.max(bw, bh) > 1.8 * Math.min(bw, bh) && Math.min(bw, bh) < 30 * this.s ? 2.2 : 1; // 빠른 공은 길게 번진다
      if (area < amin || area > amax * long || Math.max(bw, bh) > lim * long || area / (bw * bh) < 0.28) continue;
      if (weak) { // 둘레보다 확실히 밝아야 공이다(옷 무늬·글씨는 둘레도 밝다)
        const X0 = Math.max(0, x0 - 4), X1 = Math.min(w - 1, x1 + 4), Y0 = Math.max(0, y0 - 4), Y1 = Math.min(h - 1, y1 + 4), r = []; for (let x = X0; x <= X1; x += 2) r.push(c[Y0 * w + x], c[Y1 * w + x]); for (let y = Y0; y <= Y1; y += 2) r.push(c[y * w + X0], c[y * w + X1]);
        if (c[Math.round(sy / area) * w + Math.round(sx / area)] - median(r) < 28 || out.length >= 90) continue;
      }
      out.push([sx / area, sy / area]);
    }
    for (const i of on) m[i] = 0;
    return out;
  }
}
function dropStatic(fr, cell) {
  if (fr.length < 60) return fr;
  const cnt = new Map(), key = (x, y) => Math.floor(x / cell) * 10007 + Math.floor(y / cell);
  for (const [, p] of fr) for (const k of new Set(p.map((q) => key(q[0], q[1])))) cnt.set(k, (cnt.get(k) || 0) + 1);
  const thr = Math.max(8, 0.04 * fr.length), bad = new Set();
  for (const [k, v] of cnt) if (v >= thr) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) bad.add(k + a * 10007 + b);
  return bad.size ? fr.map(([f, p]) => [f, p.filter((q) => !bad.has(key(q[0], q[1])))]) : fr;
}
function declutter(fr, r) {
  return fr.map(([f, p]) => p.length <= 2 ? [f, p] : [f, p.filter((a) => p.reduce((n, b) => n + (hyp(a[0] - b[0], a[1] - b[1]) < r ? 1 : 0), 0) - 1 <= 2)]);
}

/* ---------- 궤적 ---------- */
export function buildTracks(fr, s) {
  const vmin = 4 * s, vmax = 140 * s, grav = 1.2 * s, T = fr.map((a) => a[0]), used = fr.map((a) => new Uint8Array(a[1].length));
  let active = []; const done = [];
  const near = (C, u, px, py, tol) => { let b = -1, bd = tol; for (let j = 0; j < C.length; j++) { if (u[j]) continue; const d = hyp(C[j][0] - px, C[j][1] - py); if (d < bd) { bd = d; b = j; } } return b; };
  for (let k = 0; k < fr.length; k++) {
    const C = fr[k][1], uc = used[k];
    active.sort((a, b) => b.p.length - a.p.length);
    for (const tr of active) {
      const [k1, x1, y1] = tr.p[tr.p.length - 1], [k0, x0, y0] = tr.p[tr.p.length - 2], d0 = T[k1] - T[k0], dt = T[k] - T[k1], vx = (x1 - x0) / d0, vy = (y1 - y0) / d0;
      const j = near(C, uc, x1 + vx * dt, y1 + vy * dt + grav * dt * dt, 8 * s + 0.25 * hyp(vx, vy) * Math.min(dt, 2));
      if (j >= 0) { uc[j] = 1; tr.p.push([k, C[j][0], C[j][1]]); tr.miss = 0; } else tr.miss++;
      if (T[k] - T[tr.p[tr.p.length - 1][0]] > 5) tr.miss = 9;
    }
    active = active.filter((t) => t.miss > 2 ? (done.push(t), false) : true);
    if (k < 2 || C.length > 60) continue;
    const A = fr[k - 2][1], B = fr[k - 1][1], ua = used[k - 2], ub = used[k - 1], d1 = T[k - 1] - T[k - 2], d2 = T[k] - T[k - 1];
    if (d1 > 3.2 || d2 > 3.2 || A.length > 60 || B.length > 60) continue;
    for (let i = 0; i < A.length; i++) {
      if (ua[i]) continue;
      for (let j = 0; j < B.length; j++) {
        if (ub[j]) continue;
        const vx = (B[j][0] - A[i][0]) / d1, vy = (B[j][1] - A[i][1]) / d1, sp = hyp(vx, vy);
        if (sp < vmin || sp > vmax) continue;
        const c = near(C, uc, B[j][0] + vx * d2, B[j][1] + vy * d2 + grav * d2 * d2, 5 * s + 0.15 * sp * d2);
        if (c < 0) continue;
        ua[i] = ub[j] = uc[c] = 1; active.push({ miss: 0, p: [[k - 2, ...A[i]], [k - 1, ...B[j]], [k, ...C[c]]] }); break;
      }
    }
  }
  return done.concat(active).map((t) => t.p.map(([k, x, y]) => [T[k], x, y]));
}

/* ---------- 놓친 공 다시 찾기·이어 그리기(PC의 ballrefine·gapfill) ---------- */
function fitAt(p, t) { // x는 일정 속도, y는 포물선으로 맞춰 t에서의 위치와 속도
  const t0 = p[p.length - 1][0], u = p.map((q) => q[0] - t0), v = t - t0, poly = (ys, d) => { const A = [], b = []; for (let i = 0; i <= d; i++) { A.push([]); for (let j = 0; j <= d; j++) A[i].push(u.reduce((s, q) => s + q ** (i + j), 0)); b.push(u.reduce((s, q, k) => s + ys[k] * q ** i, 0)); } return solve(A, b); };
  const cx = poly(p.map((q) => q[1]), 1), cy = p.length >= 4 ? poly(p.map((q) => q[2]), 2) : poly(p.map((q) => q[2]), 1); if (!cx || !cy) return null;
  return [cx[0] + cx[1] * v, cy[0] + cy[1] * v + (cy[2] || 0) * v * v, cx[1], cy[1] + 2 * (cy[2] || 0) * v];
}
export function refineTracks(tracks, weak, s, onBody = () => false) {
  if (!weak?.length) return { tracks, added: 0 };
  const F = weak.map((w) => w[0]), at = (f) => { let a = 0, b = F.length; while (a < b) { const m = (a + b) >> 1; if (F[m] < f - 0.01) a = m + 1; else b = m; } return a; }; let added = 0;
  const pick = (i, x, y, r) => { let m = null; for (const q of weak[i][1]) { const d = hyp(q[0] - x, q[1] - y); if (d < r && (!m || d < m.d)) m = { d, q }; } return m && !onBody(F[i], m.q) ? m.q : null; };
  const out = tracks.map((tr) => {
    const e = tr[tr.length - 1]; if (tr.length < 4 || hyp(e[1] - tr[0][1], e[2] - tr[0][2]) < 30 * s) return tr; let p = tr.slice();
    for (let i = 1; i < p.length; i++) { const a = p[i - 1][0], b = p[i][0]; if (b - a < 1.5 || b - a > 6.5) continue; const near = tr.filter((q) => q[0] > a - 4.5 && q[0] < b + 4.5), ins = []; for (let k = at(a + 0.3); k < F.length && F[k] < b - 0.3; k++) { const g = fitAt(near, F[k]); const q = g && pick(k, g[0], g[1], 14 * s); if (q) ins.push([F[k], q[0], q[1]]); } if (ins.length) { p.splice(i, 0, ...ins); i += ins.length; added += ins.length; } }
    for (const dir of [1, -1]) { let miss = 0; const st = dir > 0 ? p[p.length - 1][0] : p[0][0]; let k = dir > 0 ? at(st + 0.3) : at(st - 0.3) - 1;
      for (let n = 0; n < 5 && k >= 0 && k < F.length; n++, k += dir) { if (Math.abs(F[k] - st) > 6) break; const seg = dir > 0 ? p.slice(-5) : p.slice(0, 5).reverse(), g = fitAt(seg, F[k]); if (!g) break; const q = pick(k, g[0], g[1], 12 * s * (1 + 0.3 * n)); if (!q) { if (++miss > 0) break; continue; } if (dir > 0) p.push([F[k], ...q]); else p.unshift([F[k], ...q]); added++; } }
    return p;
  });
  return { tracks: out, added };
}
/** 끊긴 궤적 사이를 잇는 그림용 선(계산에는 쓰지 않는다) */
export function bridge(tracks, fps, s, maxGap = 0.4) {
  const T = tracks.slice().sort((a, b) => a[0][0] - b[0][0]), out = [], vmax = 160 * s * 30 / fps;
  for (let i = 1; i < T.length; i++) {
    const A = T[i - 1], B = T[i]; if (A.length < 3 || B.length < 3) continue; const fa = A[A.length - 1][0], fb = B[0][0], g = fb - fa; if (g <= 1.5 || g > maxGap * fps) continue;
    const n = Math.max(1, Math.round(g) - 1), ts = Array.from({ length: n }, (_, k) => fa + g * (k + 1) / (n + 1)), ea = ts.map((t) => fitAt(A.slice(-5), t)), eb = ts.map((t) => fitAt(B.slice(0, 5), t)); if (ea.some((v) => !v) || eb.some((v) => !v)) continue;
    let k = 0; const d = ea.map((v, j) => hyp(v[0] - eb[j][0], v[1] - eb[j][1])); d.forEach((v, j) => { if (v < d[k]) k = j; }); let P;
    if (d[k] < 25 * s) P = ts.map((t, j) => [t, ...(j <= k ? ea[j] : eb[j]).slice(0, 2)]); else { const p0 = fitAt(A.slice(-5), fa), p1 = fitAt(B.slice(0, 5), fb); P = ts.map((t) => { const q = (t - fa) / g, h0 = 2 * q ** 3 - 3 * q * q + 1, h1 = q ** 3 - 2 * q * q + q, h2 = 3 * q * q - 2 * q ** 3, h3 = q ** 3 - q * q; return [t, h0 * p0[0] + h1 * p0[2] * g + h2 * p1[0] + h3 * p1[2] * g, h0 * p0[1] + h1 * p0[3] * g + h2 * p1[1] + h3 * p1[3] * g]; }); }
    P = [A[A.length - 1], ...P, B[0]]; if (P.some((q, j) => j && hyp(q[1] - P[j - 1][1], q[2] - P[j - 1][2]) > vmax * Math.max(1, q[0] - P[j - 1][0]))) continue; out.push(P);
  }
  return out;
}
function bodyTest(poses, fps, s) { // 팔·몸 위의 흰 점은 공으로 보지 않는다
  if (!poses.length) return () => false; const T = poses.map((p) => p.t);
  return (f, [x, y]) => {
    const t = f / fps; let a = 0, b = T.length; while (a < b) { const m = (a + b) >> 1; if (T[m] < t) a = m + 1; else b = m; } const i = a > 0 && (a >= T.length || t - T[a - 1] < T[a] - t) ? a - 1 : a; if (i >= T.length || Math.abs(T[i] - t) > 0.09) return false;
    for (const { k } of poses[i].people) { for (const [e, w] of [[13, 15], [14, 16]]) if (k[e][2] > 0.45 && k[w][2] > 0.45) { const dx = k[w][0] - k[e][0], dy = k[w][1] - k[e][1], u = Math.max(0, Math.min(1, ((x - k[e][0]) * dx + (y - k[e][1]) * dy) / (dx * dx + dy * dy || 1))); if (hyp(k[e][0] + u * dx - x, k[e][1] + u * dy - y) < 11 * s) return true; } const c = [11, 12, 23, 24].map((j) => k[j]).filter((q) => q[2] > 0.45); if (c.length === 4 && x > Math.min(...c.map((q) => q[0])) - 6 * s && x < Math.max(...c.map((q) => q[0])) + 6 * s && y > Math.min(...c.map((q) => q[1])) && y < Math.max(...c.map((q) => q[1]))) return true; }
    return false;
  };
}

/** 팔·다리에 붙어 움직이는 흰 점(손목 밴드·무릎 보호대)을 공 궤적에서 뺀다 */
function dropLimb(tracks, poses, fps) {
  if (!poses.length) return tracks; const T = poses.map((p) => p.t), LS = [[13, 15, 0.45], [14, 16, 0.45], [11, 13, 0], [12, 14, 0], [23, 25, 0], [24, 26, 0], [25, 27, 0], [26, 28, 0]];
  return tracks.filter((tr) => {
    if (tr.length < 4) return true; let n = 0, on = 0, inb = 0, tr0 = 0;
    for (const [f, x, y] of tr) {
      const t = f / fps; let a = 0, b = T.length; while (a < b) { const m = (a + b) >> 1; if (T[m] < t) a = m + 1; else b = m; } const i = a > 0 && (a >= T.length || t - T[a - 1] < T[a] - t) ? a - 1 : a; if (i >= T.length || Math.abs(T[i] - t) > 0.09) continue; n++;
      for (const { k } of poses[i].people) { const tor = hyp((k[11][0] + k[12][0] - k[23][0] - k[24][0]) / 2, (k[11][1] + k[12][1] - k[23][1] - k[24][1]) / 2); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of k) if (q[2] > 0.25) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } if (x > x0 - 0.3 * tor && x < x1 + 0.3 * tor && y > y0 - 0.3 * tor && y < y1 + 0.3 * tor) { inb++; tr0 = tor; }
        if (LS.some(([p, q, e]) => { if (k[p][2] < 0.4 || k[q][2] < 0.4) return false; const dx = (k[q][0] - k[p][0]) * (1 + e), dy = (k[q][1] - k[p][1]) * (1 + e), u = Math.max(0, Math.min(1, ((x - k[p][0]) * dx + (y - k[p][1]) * dy) / (dx * dx + dy * dy || 1))); return hyp(k[p][0] + u * dx - x, k[p][1] + u * dy - y) < 0.17 * tor; })) { on++; break; } }
    }
    const a = tr[0], b = tr[tr.length - 1], v = hyp(b[1] - a[1], b[2] - a[2]) / ((b[0] - a[0]) / fps); // 몸 둘레에서 몸만큼 느리게 움직이면 몸 윤곽이다
    return !(n >= 3 && (on / n > 0.6 || inb / n > 0.7 && v < 4.5 * tr0));
  });
}
/** 고른 사람의 손 근처에서 출발해 반대쪽으로 날아간 공 = 친 공 */
export function hitsOf(tracks, series, cal, side, fps) {
  const a = project(cal.P, [0, TW / 2, 0]), b = project(cal.P, [TL, TW / 2, 0]), X = [b[0] - a[0], b[1] - a[1]], L2 = X[0] ** 2 + X[1] ** 2, sg = side === 'L' ? 1 : -1, out = [];
  for (const tr of tracks) {
    if (tr.length < 4) continue; const e = tr[tr.length - 1], go = ((e[1] - tr[0][1]) * X[0] + (e[2] - tr[0][2]) * X[1]) / L2 * sg, dt = (e[0] - tr[0][0]) / fps; if (go < 0.1 || go / dt < 0.8) continue; const t = tr[0][0] / fps; let m = null; for (const p of series) { const d = Math.abs(p.t - t); if (d < 0.12 && (!m || d < m.d)) m = { d, k: p.k }; } if (!m) continue;
    const k = m.k, tor = hyp((k[11][0] + k[12][0] - k[23][0] - k[24][0]) / 2, (k[11][1] + k[12][1] - k[23][1] - k[24][1]) / 2), d = Math.min(...[15, 16].filter((j) => k[j][2] > 0.3).map((j) => hyp(k[j][0] - tr[0][1], k[j][1] - tr[0][2]))); if (d < 1.3 * tor && (!out.length || t - out[out.length - 1] > 0.4)) out.push(t);
  }
  return out;
}

/* ---------- 바운드 ---------- */
function polyDist(poly, x, y) { // 안쪽 +, 바깥 -
  let inside = false, d = 1e9;
  for (let i = 0, j = 3; i < 4; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    d = Math.min(d, hyp(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  }
  return inside ? d : -d;
}
const endV = (a, n = 3) => { const b = a.slice(-n), e = b[b.length - 1]; return [(e[1] - b[0][1]) / (e[0] - b[0][0]), (e[2] - b[0][2]) / (e[0] - b[0][0])]; };
const startV = (a, n = 3) => { const b = a.slice(0, n), e = b[b.length - 1]; return [(e[1] - b[0][1]) / (e[0] - b[0][0]), (e[2] - b[0][2]) / (e[0] - b[0][0])]; };
function splitKinks(tracks, poly, s) {
  const out = [];
  for (const a of tracks) {
    if (a.length < 5) { out.push(a); continue; }
    const cuts = [];
    for (let i = 2; i < a.length - 2; i++) {
      const v = (p, q) => [(q[1] - p[1]) / (q[0] - p[0]), (q[2] - p[2]) / (q[0] - p[0])], v0 = v(a[i - 1], a[i]), v1 = v(a[i], a[i + 1]);
      if (v1[1] - v0[1] < -8 * s && v0[0] * v1[0] > 0 && polyDist(poly, a[i][1], a[i][2]) > -15 * s && (!cuts.length || i - cuts[cuts.length - 1] >= 2)) cuts.push(i);
    }
    let b = 0; for (const i of cuts) { out.push(a.slice(b, i + 1)); b = i + 1; } out.push(a.slice(b));
  }
  return out.filter((o) => o.length >= 2);
}
function simulate(p0, v0, ts) {
  const out = ts.map(() => p0.slice());
  for (const sg of [-1, 1]) {
    const idx = ts.map((t, i) => i).filter((i) => ts[i] * sg > 0).sort((a, b) => Math.abs(ts[a]) - Math.abs(ts[b]));
    let p = p0.slice(), v = v0.slice(), t = 0; const h = sg / 240;
    const acc = (u) => { const k = -KD * hyp(...u); return [k * u[0], k * u[1], k * u[2] - G]; };
    for (const i of idx) {
      while (Math.abs(ts[i] - t) > 1e-9) {
        const st = Math.abs(ts[i] - t) > Math.abs(h) ? h : ts[i] - t, k1 = acc(v), vm = v.map((q, j) => q + 0.5 * st * k1[j]), k2 = acc(vm);
        p = p.map((q, j) => q + st * vm[j]); v = v.map((q, j) => q + st * k2[j]); t += st;
        if (!(hyp(...v) < 200)) return ts.map(() => [1e6, 1e6, 1e6]);
      }
      out[i] = p.slice();
    }
  }
  return out;
}
function fitFlight(cal, pts, f0, p0, fps, dir) {
  const ts = pts.map((p) => (p[0] - f0) / fps);
  const res = (v) => { const X = simulate(p0, v, ts), o = []; X.forEach((x, i) => { const u = project(cal.P, x); o.push(Number.isFinite(u[0]) ? u[0] - pts[i][1] : 1e4, Number.isFinite(u[1]) ? u[1] - pts[i][2] : 1e4); }); return o; };
  let best = null;
  for (const sp of [4, 8, 14]) { const r = lm(res, [dir * sp, 0, mean(ts) < 0 ? -2.5 : 2.5], { iters: 25, eps: 1e-4, robust: 3 }), rms = Math.sqrt(mean(r.r.map((v) => v * v))); if (!best || rms < best.rms) best = { rms, v: r.p }; }
  const t0 = Math.min(...ts), e = 1 / 240, [a, b] = simulate(p0, best.v, [t0, t0 + e]), X = simulate(p0, best.v, ts);
  best.speed = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / e;
  best.ok = X.every((x) => x[2] > -0.3 && x[2] < 1.6 && x[0] > -2.5 && x[0] < TL + 2.5 && x[1] > -1.5 && x[1] < TW + 1.5);
  return best;
}
function bounces(tracks, cal, fps, s) {
  const poly = WORLD.map((X) => project(cal.P, X).slice(0, 2)), a0 = project(cal.P, [0, TW / 2, 0]), a1 = project(cal.P, [TL, TW / 2, 0]), ax = [a1[0] - a0[0], a1[1] - a0[1]];
  const sg = splitKinks(tracks.filter((t) => t.length >= 3), poly, s).sort((a, b) => a[0][0] - b[0][0]), out = [];
  for (let ia = 0; ia < sg.length; ia++) {
    const A0 = sg[ia]; if (A0.length < 3) continue;
    let best = null;
    for (const A of A0.length >= 4 ? [A0, A0.slice(0, -1)] : [A0]) {
      const [tA, xA, yA] = A[A.length - 1], vA = endV(A), va = hyp(...vA);
      if (va < 3 * s) continue;
      for (let ib = 0; ib < sg.length; ib++) {
        const B = sg[ib], gap = B[0][0] - tA;
        if (gap <= 0) continue; if (gap > 4) { if (B[0][0] > tA + 4) break; continue; }
        if (ib === ia || B.length < 3) continue;
        const vB = startV(B);
        // 옆에서 찍으면 바운드 전후 좌우 진행 방향이 같고, 뒤에서 찍으면(좌우 움직임이 거의 없음) 부호가 흔들릴 수 있다
        if ((vA[0] * vB[0] <= 0 && Math.max(Math.abs(vA[0]), Math.abs(vB[0])) > 2.5 * s) || vB[1] - vA[1] > -8 * s) continue;
        const u = Math.max(0, Math.min(gap, (B[0][2] - vB[1] * gap - yA) / (vA[1] - vB[1]))), ja = [xA + vA[0] * u, yA + vA[1] * u], jb = [B[0][1] - vB[0] * (gap - u), B[0][2] - vB[1] * (gap - u)], d = hyp(ja[0] - jb[0], ja[1] - jb[1]);
        if (d > 35 * s + 0.3 * va * gap) continue;
        const J = [(ja[0] + jb[0]) / 2, (ja[1] + jb[1]) / 2];
        if (polyDist(poly, J[0], J[1]) < -6 * s) continue;
        if (!best || d < best.d) best = { d, B, J, A, f: tA + u };
      }
    }
    if (!best) continue;
    const [x, y] = toPlane(cal, ...best.J, BR); if (!(x > -0.05 && x < TL + 0.05 && y > -0.05 && y < TW + 0.05)) continue;
    const e = endV(best.A), dir = e[0] * ax[0] + e[1] * ax[1] > 0 ? 1 : -1;
    out.push({ f: best.f, x: Math.max(0, Math.min(TL, x)), y: Math.max(0, Math.min(TW, y)), dir, A: best.A, B: best.B, J: best.J, fit: best.A.length >= 4 ? fitFlight(cal, best.A.slice(-8), best.f, [x, y, BR], fps, dir) : null });
  }
  out.sort((a, b) => a.f - b.f); const ded = [];
  for (const o of out) { const l = ded[ded.length - 1]; if (l && o.f - l.f < 2.5 && hyp(o.x - l.x, o.y - l.y) < 0.3) { if (o.A.length > l.A.length) ded[ded.length - 1] = o; } else ded.push(o); }
  return ded;
}

/* ---------- 타구·랠리 ---------- */
function strokesOf(bs, fps) {
  const g = [];
  for (const b of bs) { b.t = b.f / fps; b.h = b.dir > 0 ? 'L' : 'R'; b.opp = b.h === 'L' ? b.x > TL / 2 : b.x < TL / 2; const l = g[g.length - 1]; if (l && l.h === b.h && b.t - l.b[l.b.length - 1].t < 0.8) l.b.push(b); else g.push({ h: b.h, b: [b] }); }
  const out = [];
  for (const { h, b } of g) {
    const lb = b.find((q) => q.opp), ob = b.find((q) => !q.opp); if (!lb) continue;
    const serve = !!ob && ob.t < lb.t; let v = null;
    if (serve) { if (lb.t - ob.t > 0.08) v = hyp(lb.x - ob.x, lb.y - ob.y) / (lb.t - ob.t); } else if (lb.fit && lb.fit.ok && lb.fit.rms <= 8 && lb.fit.speed > 1 && lb.fit.speed < 27.8) v = lb.fit.speed;
    out.push({ t: lb.t, h, serve, x: lb.x, y: lb.y, kmh: v == null ? null : v * 3.6 });
  }
  return out;
}
function ralliesOf(st, tracks, fps, cuts) {
  const bf = tracks.flatMap((t) => t.map((p) => p[0])).sort((a, b) => a - b);
  const seen = (a, b) => bf.reduce((n, f) => n + (f > a * fps && f < b * fps ? 1 : 0), 0) / Math.max(1, (b - a) * fps) >= 0.25;
  const cut = (a, b) => cuts.some((c) => c > a && c < b);
  let R = [];
  for (const s of st) { const l = R[R.length - 1], p = l && l[l.length - 1].t, g = s.t - p; if (l && !cut(p, s.t) && (g < 3.5 || (g < 4.5 && seen(p, s.t)))) l.push(s); else R.push([s]); }
  for (let i = 0; i < R.length && R.length > 1;) {
    if (R[i].length !== 1) { i++; continue; }
    const t = R[i][0].t, pv = i > 0 ? R[i - 1][R[i - 1].length - 1].t : null, nx = i + 1 < R.length ? R[i + 1][0].t : null, gp = pv != null && !cut(pv, t) ? t - pv : 1e9, gn = nx != null && !cut(t, nx) ? nx - t : 1e9;
    if (Math.min(gp, gn) >= 4.5) { i++; continue; }
    if (gp <= gn) R[i - 1].push(R[i][0]); else R[i + 1].unshift(R[i][0]);
    R.splice(i, 1); i = 0;
  }
  return R.map((r) => {
    const k = [];
    for (const s of r) { const l = k[k.length - 1]; if (l && l.h === s.h && s.t - l.t < 0.55) { if (l.kmh == null && s.kmh != null && !l.serve) k[k.length - 1] = s; } else k.push(s); }
    let o = 0; k.forEach((s, i) => { o += i && k[i - 1].h === s.h ? 2 : 1; s.order = o; });
    return k;
  });
}

/* ---------- 선수 ----------
   poses: [{t, people:[{side, k:[[x,y,신뢰도] × 33]}]}] (MediaPipe 관절 번호) */
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const angle = (a, b, c) => { const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (hyp(...u) * hyp(...v) + 1e-9)))) * 180 / Math.PI; };
export function locatePlayers(poses, cal) {
  const nom = { L: [-1, TW / 2], R: [TL + 1, TW / 2] }, out = { L: [], R: [] };
  for (const h of 'LR') {
    const d = [nom[h][0] - cal.cam[0], nom[h][1] - cal.cam[1]], upOK = Math.abs(d[0]) / (hyp(...d) + 1e-9) >= 0.35;
    const inZone = (x, y) => !(x > 0.15 && x < TL - 0.15 && (y < -0.35 || y > TW + 0.35)) && (h === 'L' ? x > -3.6 && x < 0.6 : x > TL - 0.6 && x < TL + 3.6) && y > -1.8 && y < TW + 1.8;
    const feet = (k) => { const a = k[27][2], b = k[28][2]; if (Math.max(a, b) < 0.5 || Math.min(a, b) < 0.12) return null; // 옆에서 찍으면 뒤쪽 발은 신뢰도가 낮게 나온다
      const m = mid(k[27], k[28]), w = toPlane(cal, m[0], m[1], -TABLE_H + ANKLE_H); return w.every(Number.isFinite) && inZone(...w) ? w : null; };
    const xs = []; for (const f of poses) for (const p of f.people) { if (p.side !== h) continue; const w = feet(p.k); if (w) xs.push(w[0]); }
    const xm = xs.length >= 12 ? median(xs) : h === 'L' ? -0.7 : TL + 0.7;
    let last = null, off = 0;
    for (const f of poses) {
      let best = null;
      for (const p of f.people) {
        if (p.side !== h) continue; const k = p.k, sh = mid(k[11], k[12]), w = feet(k); let c = null;
        if (k[11][2] < 0.4 || k[12][2] < 0.4) continue;
        const xr = last && f.t - last.t < 3 ? last.x : xm;
        if (w) { const r = toVertical(cal, sh[0], sh[1], w[0]); c = { x: w[0], y: w[1], feet: true, off: r && Math.abs(w[1] - r[0]) < 1 ? w[1] - r[0] : null }; }
        else if (upOK && Math.max(k[27][2], k[28][2]) < 0.7) {
          const r = toVertical(cal, sh[0], sh[1], xr); if (!r || r[1] < 0.1 || r[1] > 1.1) continue;
          const tor = hyp(sh[0] - (k[23][0] + k[24][0]) / 2, sh[1] - (k[23][1] + k[24][1]) / 2), ex = cal.f * 0.5 / r[2]; if (tor < 0.45 * ex || tor > 1.7 * ex) continue;
          const y = r[0] + off; if (y < -1.8 || y > TW + 1.8) continue; c = { x: xr, y, feet: false };
        }
        if (!c) continue;
        let d2; if (last && f.t - last.t < 1.2) { d2 = hyp(c.x - last.x, c.y - last.y); if (d2 > 2) continue; } else d2 = hyp(c.x - nom[h][0], c.y - nom[h][1]);
        d2 += c.feet ? 0 : 0.3; if (!best || d2 < best.d) best = { d: d2, c, k };
      }
      if (!best) continue;
      if (best.c.feet && best.c.off != null) off = 0.5 * off + 0.5 * best.c.off;
      last = { t: f.t, x: best.c.x, y: best.c.y }; out[h].push({ t: f.t, x: best.c.x, y: best.c.y, feet: best.c.feet, k: best.k });
    }
  }
  return out;
}
const smooth = (v) => v.map((_, i) => median(v.slice(Math.max(0, i - 1), i + 2)));
function path(t, cols, delta) { // 관절 떨림은 세지 않고 delta 이상 벗어난 움직임만 더한다
  const inc = new Array(t.length).fill(0); let a = cols.map((c) => c[0]), tl = t[0];
  for (let i = 1; i < t.length; i++) { const p = cols.map((c) => c[i]); if (t[i] - tl > 1) { a = p; tl = t[i]; continue; } tl = t[i]; const d = hyp(...p.map((v, j) => v - a[j])); if (d >= delta) { inc[i] = d; a = p; } }
  return inc;
}
export function posture(k) {
  const ok = (...i) => i.every((j) => k[j][2] > 0.6), o = {};
  if (ok(23, 25, 27) || ok(24, 26, 28)) { const a = []; if (ok(23, 25, 27)) a.push(angle(k[23], k[25], k[27])); if (ok(24, 26, 28)) a.push(angle(k[24], k[26], k[28])); o.knee = mean(a); }
  if (ok(11, 12, 23, 24)) { const s = mid(k[11], k[12]), h = mid(k[23], k[24]); o.lean = Math.atan2(Math.abs(s[0] - h[0]), h[1] - s[1]) * 180 / Math.PI; }
  if (ok(11, 12, 23, 24, 27, 28)) { const s = mid(k[11], k[12]), h = mid(k[23], k[24]); o.stance = hyp(k[27][0] - k[28][0], k[27][1] - k[28][1]) / (hyp(s[0] - h[0], s[1] - h[1]) + 1e-6); }
  return o;
}
export function playerStats(s, wins, side, dur, poseN) {
  if (s.length < 8) return { ok: false, n: s.length };
  const t = s.map((p) => p.t), x = smooth(s.map((p) => p.x)), y = smooth(s.map((p) => p.y)), inR = (q) => wins.some(([a, b]) => q >= a && q <= b);
  const lat = path(t, [y], 0.1), fi = s.map((p, i) => i).filter((i) => s[i].feet), tot = path(fi.map((i) => t[i]), [fi.map((i) => x[i]), fi.map((i) => y[i])], 0.15);
  const use = s.map((_, i) => i).filter((i) => inR(t[i])), u = use.length >= 8 ? use : s.map((_, i) => i), uf = u.filter((i) => s[i].feet), ps = u.map((i) => posture(s[i].k));
  const g = (k) => { const v = ps.map((p) => p[k]).filter(Number.isFinite); return v.length >= Math.max(6, u.length * 0.15) ? median(v) : null; };
  const back = uf.map((i) => side === 'L' ? -x[i] : x[i] - TL), ys = u.map((i) => y[i]), sgn = side === 'L' ? 1 : -1; // 선수가 네트를 볼 때 +가 오른쪽이 되게
  return { ok: true, n: s.length, cover: Math.min(1, s.length / Math.max(1, poseN)), feet: fi.length / s.length, lateral: lat.reduce((a, b) => a + b, 0), total: fi.length > s.length * 0.5 ? tot.reduce((a, b) => a + b, 0) : null,
    rally: wins.map(([a, b]) => lat.reduce((q, v, i) => q + (t[i] >= a && t[i] <= b ? v : 0), 0)), center: sgn * -(median(ys) - TW / 2), width: quantile(ys, 0.95) - quantile(ys, 0.05), back: uf.length > u.length * 0.3 ? median(back) : null, knee: g('knee'), lean: g('lean'), stance: g('stance') };
}

/* ---------- 전체 정리 ---------- */
export function summarize({ frames, weak = [], cuts = [], poses = [], cal, fps, scale, dur }) {
  const cs = cuts.map((f) => f / fps);
  const fr = declutter(dropStatic(frames, 8 * scale), 22 * scale), t0 = dropLimb(buildTracks(fr, scale), poses, fps), { tracks, added } = refineTracks(t0, weak, scale, bodyTest(poses, fps, scale)), bs = bounces(t0, cal, fps, scale), st = strokesOf(bs, fps), R = ralliesOf(st, t0, fps, cs); // 바운드·속도는 또렷한 공으로만 계산하고, 다시 찾은 공은 궤적 그림에 쓴다
  const rallies = R.map((r, i) => ({ n: i + 1, start: r[0].t, end: r[r.length - 1].t, hits: r[r.length - 1].order, seen: r.length, max: Math.max(0, ...r.map((s) => s.kmh || 0)) || null }));
  R.forEach((r, i) => r.forEach((s) => { s.rally = i + 1; }));
  const strokes = R.flat(), wins = rallies.map((r) => [r.start - 1, r.end + 1]), pl = locatePlayers(poses, cal), players = {};
  for (const h of 'LR') {
    const q = strokes.filter((s) => s.h === h), v = q.filter((s) => !s.serve && s.kmh != null).map((s) => s.kmh);
    players[h] = { ...playerStats(pl[h], wins, h, dur, poses.length), strokes: q.length, serves: rallies.filter((_, i) => R[i][0].serve && R[i][0].h === h).length, speed: v.length >= 3 ? { n: v.length, med: median(v), max: Math.max(...v) } : null, land: q.map((s) => [s.x, s.y]) };
  }
  return { fps, dur, scale, tracks, refined: added, bounces: bs.map((b) => ({ t: b.t, x: b.x, y: b.y, u: b.J[0], v: b.J[1], h: b.h })), strokes, rallies, players, series: pl, hitsMean: rallies.length ? mean(rallies.map((r) => r.hits)) : 0, hitsMax: Math.max(0, ...rallies.map((r) => r.hits)), cuts: cs };
}

/* ---------- 선수만 분석(탁구대가 안 보이는 레슨 영상) ---------- */
export function summarizePerson({ series, hz, dur, height = 1.7 }) {
  const s = series.filter((p) => [11, 12, 23, 24].every((i) => p.k[i][2] > 0.5));
  if (s.length < 10) return { ok: false, dur, series };
  const body = median(s.filter((p) => p.k[27][2] > 0.5 && p.k[28][2] > 0.5).map((p) => { const a = mid(p.k[11], p.k[12]), b = mid(p.k[27], p.k[28]); return (b[1] - a[1]) / 0.8; }));
  const tors = median(s.map((p) => { const a = mid(p.k[11], p.k[12]), b = mid(p.k[23], p.k[24]); return hyp(a[0] - b[0], a[1] - b[1]); })), px = Number.isFinite(body) && body > 0 ? body : tors / 0.29, m = height / px; // m: 1픽셀이 몇 미터인지(키로 어림)
  const t = s.map((p) => p.t), hx = smooth(s.map((p) => mid(p.k[23], p.k[24])[0] * m)), inc = path(t, [hx], 0.1);
  const hand = (w) => { const v = [0]; for (let i = 1; i < s.length; i++) { const d = t[i] - t[i - 1], a = mid(s[i].k[11], s[i].k[12]), b = mid(s[i - 1].k[11], s[i - 1].k[12]); v.push(d > 0 && d < 0.25 && s[i].k[w][2] > 0.4 && s[i - 1].k[w][2] > 0.4 ? hyp((s[i].k[w][0] - a[0]) - (s[i - 1].k[w][0] - b[0]), (s[i].k[w][1] - a[1]) - (s[i - 1].k[w][1] - b[1])) * m / d : 0); } return v; };
  const V = [hand(15), hand(16)], q = V.map((v) => quantile(v, 0.9)), right = q[1] >= q[0], v = V[right ? 1 : 0], thr = Math.max(2, 0.45 * quantile(v, 0.98)), sw = [];
  for (let i = 1; i < v.length - 1; i++) if (v[i] >= thr && v[i] >= v[i - 1] && v[i] >= v[i + 1]) { const l = sw[sw.length - 1]; if (l && t[i] - l.t < 0.55) { if (v[i] > l.v) sw[sw.length - 1] = { t: t[i], v: v[i], i }; } else sw.push({ t: t[i], v: v[i], i }); }
  const ps = s.map((p) => posture(p.k)), g = (k, f = median) => { const a = ps.map((p) => p[k]).filter(Number.isFinite); return a.length > 8 ? f(a) : null; };
  const spread = (a) => a.length > 4 ? (quantile(a, 0.75) - quantile(a, 0.25)) : null;
  return { ok: true, dur, series, n: s.length, cover: Math.min(1, s.length / Math.max(1, dur * hz)), lateral: inc.reduce((a, b) => a + b, 0), knee: g('knee'), kneeMin: g('knee', (a) => quantile(a, 0.1)), lean: g('lean'), stance: g('stance'), hand: sw.length < 6 || Math.max(...q) < 1.3 * Math.min(...q) ? null : right ? '오른손' : '왼손', swings: sw.map((x) => ({ t: x.t, v: x.v, knee: ps[x.i].knee ?? null })), swingSpread: spread(sw.map((x) => x.v)), swingV: sw.length ? median(sw.map((x) => x.v)) : null };
}
