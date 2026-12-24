// 고른 사람만 계속 따라가기. 화면(DOM)을 쓰지 않는다.
// 직전 관절로 다음 상자를 잡아 관절을 찾고, 1초마다 사람 찾기 결과와 견줘 다른 사람으로 옮겨 가지 않았는지 확인한다.
const hyp = Math.hypot, mean = (a) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
const CORE = [11, 12, 23, 24, 13, 14, 25, 26];
export const sigD = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.sqrt(a[i] * b[i]); return Math.sqrt(Math.max(0, 1 - s)); }; // 0 같은 옷 색 ~ 1 전혀 다름
export const iou = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w <= 0 || h <= 0) return 0; const i = w * h; return i / (a.w * a.h + b.w * b.h - i); };
const cen = (b) => [b.x + b.w / 2, b.y + b.h / 2];
export const coreV = (k) => mean(CORE.slice(0, 4).map((i) => k[i][2])) * 0.7 + mean(CORE.slice(4).map((i) => k[i][2])) * 0.3;
export function boxOfK(k, prev) { // 관절에서 사람 상자. 다리가 가려지면 직전 상자 크기를 지킨다
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of k) if (p[2] > 0.3) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  if (x1 < x0) return prev; let w = x1 - x0, h = y1 - y0; const pw = w * 0.08, ph = h * 0.05; x0 -= pw; w += 2 * pw; y0 -= ph; h += 2 * ph;
  if (prev) { if (h < 0.85 * prev.h) h = 0.85 * prev.h; if (w < 0.6 * prev.w) { x0 -= (0.6 * prev.w - w) / 2; w = 0.6 * prev.w; } } return { x: x0, y: y0, w, h };
}
export const boxAt = (list, x, y) => { let m = null; for (const p of list) { const b = p.box || p, pad = 0.12 * b.h; if (x < b.x - pad || x > b.x + b.w + pad || y < b.y - pad || y > b.y + b.h + pad) continue; const c = cen(b), d = hyp((c[0] - x) / b.w, (c[1] - y) / b.h); if (!m || d < m.d) m = { d, p }; } return m?.p; };

/** 여러 장면에서 찾은 사람을 같은 사람끼리 묶는다. shots: [{t, ppl:[{box, sig, k}]}] → 각 사람에 id를 붙이고 묶음 목록을 준다 */
export function groupPeople(shots) {
  const G = [];
  shots.forEach((s, si) => {
    const pairs = []; s.ppl.forEach((p, i) => G.forEach((g, j) => { const lp = g.m[g.m.length - 1].p, l = lp.box, a = cen(p.rb || p.box), b = cen(lp.rb || l), c = 0.9 * Math.min(...g.m.map((q) => sigD(q.p.sig, p.sig))) + 0.25 * hyp(a[0] - b[0], a[1] - b[1]) / l.h + 0.6 * Math.abs(Math.log(p.box.h / l.h)); if (c < 0.95) pairs.push([c, i, j]); }));
    const ui = new Set(), uj = new Set(); for (const [, i, j] of pairs.sort((a, b) => a[0] - b[0])) if (!ui.has(i) && !uj.has(j)) { ui.add(i); uj.add(j); s.ppl[i].id = j; G[j].m.push({ si, p: s.ppl[i] }); }
    s.ppl.forEach((p, i) => { if (!ui.has(i)) { p.id = G.length; G.push({ id: G.length, m: [{ si, p }] }); } });
  });
  for (const g of G) { g.h = mean(g.m.map((q) => q.p.box.h)); g.n = g.m.length; const c = g.m.map((q) => cen(q.p.box)), mx = mean(c.map((q) => q[0])); g.move = mean(c.map((q) => Math.abs(q[0] - mx))) / g.h; g.v = mean(g.m.map((q) => coreV(q.p.k))); g.arm = mean(g.m.map(({ p: { k } }) => mean([k[13][2], k[14][2], k[15][2], k[16][2]]))); }
  return G;
}

/** targets: {이름: {sigs:[…], seeds:[{t, box}], inSide?(box,k)}} , api: {pose(fr,box), detect(fr)} */
export class Follower {
  constructor(targets, api) { this.api = api; this.T = Object.entries(targets).map(([id, o]) => ({ id, ...o, box: null, k: null, t: -9, miss: 0, odd: 0, n: 0 })); this.det = -9; this.nDet = 0; this.sw = 0; }
  cut() { for (const q of this.T) { q.box = q.k = null; q.miss = 9; q.t = -9; } this.det = -9; }
  sigCost(q, s) { return q.sigs?.length ? Math.min(...q.sigs.map((a) => sigD(a, s))) : 0.3; }
  async acquire(fr, all) { // 사람 찾기 → 고른 사람에게 배정
    const D = await this.api.detect(fr); this.det = fr.t; this.nDet++; const pairs = [];
    for (const q of this.T) {
      const F = q.fit ? D.map((d) => q.fit(d)) : null, top = F ? Math.max(0.02, ...F) : 1, off = F && q.box && fr.t - q.t < 2.5 && top > 0.15 && q.fit(q.box) < 0.3 * top; // 자리·크기가 선수답지 않은 사람(볼보이·심판)을 따라가고 있으면 놓고 다시 고른다
      const lost = !q.k || off; D.forEach((d, i) => {
        const sc = this.sigCost(q, d.sig); let c = sc + (F ? 0.7 * (1 - F[i] / top) : 0); const dt = fr.t - q.t;
        if (q.box && dt < 2.5 && !off) { const a = cen(q.box), b = cen(d), g = hyp(a[0] - b[0], a[1] - b[1]) / q.box.h; if (g > 0.5 + 1.6 * dt) return; c += 0.6 * g + 0.4 * Math.abs(Math.log(d.h / q.box.h)); }
        else if (!F || top < 0.15) { const s = q.seeds?.length ? q.seeds.reduce((m, x) => Math.abs(x.t - fr.t) < Math.abs(m.t - fr.t) ? x : m) : null; if (s) { const a = cen(s.box), b = cen(d), g = hyp(a[0] - b[0], a[1] - b[1]) / s.box.h; if (g > 3.5) return; const z = Math.abs(Math.log(d.h / s.box.h)); if (z > 0.8) return; c += 0.12 * g + 0.4 * z; } }
        if (sc > (lost ? 0.72 : 0.85)) return; if (q.inSide && !q.inSide(d)) return; pairs.push([c, q, i]);
      });
    }
    const uq = new Set(), ui = new Set(), got = new Map(); for (const [, q, i] of pairs.sort((a, b) => a[0] - b[0])) if (!uq.has(q) && !ui.has(i)) { uq.add(q); ui.add(i); got.set(q, D[i]); }
    for (const q of this.T) { const d = got.get(q); if (!q.k || all) { if (d) { q.box = { x: d.x, y: d.y, w: d.w, h: d.h }; q.ref = q.box; q.fresh = true; } continue; }
      if (d && iou(d, q.box) > 0.3) { q.odd = 0; q.ref = { x: d.x, y: d.y, w: d.w, h: d.h }; continue; } // 지금 따라가는 사람이 맞다
      if (d && ++q.odd >= 1 && this.sigCost(q, d.sig) < 0.5) { q.box = { x: d.x, y: d.y, w: d.w, h: d.h }; q.ref = q.box; q.fresh = true; q.odd = 0; this.sw++; } else if (!d && ++q.odd >= 3) { q.k = null; q.miss = 9; q.odd = 0; }
    }
  }
  async step(fr) {
    if (this.T.some((q) => q.miss > 2 || !q.box) ? fr.t - this.det > 0.25 : fr.t - this.det > 1) await this.acquire(fr);
    const out = [];
    for (const q of this.T) {
      if (!q.box || (q.miss > 2 && !q.fresh)) continue; const p = q.k, dt = fr.t - q.t; let b = q.box; q.fresh = false;
      let k = await this.api.pose(fr, b); const v = coreV(k), nb = boxOfK(k, q.ref || b), a = cen(nb), c = cen(b), g = hyp(a[0] - c[0], a[1] - c[1]) / b.h;
      if (v < 0.3 || g > 0.7 || nb.h > 1.9 * b.h) { q.miss++; if (q.miss > 2) q.k = null; continue; }
      if (p && dt < 0.12) k = unswap(p, k, b.h); q.k = k; q.box = nb; q.t = fr.t; q.miss = 0; q.n++; out.push({ side: q.id, k });
    }
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const A = this.T.find((q) => q.id === out[i].side), B = this.T.find((q) => q.id === out[j].side); if (iou(A.box, B.box) > 0.75) { const w = A.miss || coreV(A.k) < coreV(B.k) ? A : B; w.k = null; w.miss = 9; out.splice(w === A ? i : j, 1); return out; } } // 둘이 한 사람에게 겹치면 하나를 놓는다
    return out;
  }
}
const PAIR = [[13, 14, 15, 16], [25, 26, 27, 28, 29, 30, 31, 32]];
function unswap(p, k, h) { // 팔끼리·다리끼리 왼쪽과 오른쪽이 한 순간 뒤바뀐 것을 되돌린다
  let o = k; for (const g of PAIR) { let a = 0, b = 0, n = 0; for (let i = 0; i < 4; i += 2) { const l = g[i], r = g[i + 1]; if ([p[l], p[r], k[l], k[r]].some((q) => q[2] < 0.4)) continue; n++; a += hyp(p[l][0] - k[l][0], p[l][1] - k[l][1]) + hyp(p[r][0] - k[r][0], p[r][1] - k[r][1]); b += hyp(p[l][0] - k[r][0], p[l][1] - k[r][1]) + hyp(p[r][0] - k[l][0], p[r][1] - k[l][1]); } if (n === 2 && a > 0.2 * h && b < 0.35 * a) { if (o === k) o = k.slice(); for (let i = 0; i < g.length; i += 2) { o[g[i]] = k[g[i + 1]]; o[g[i + 1]] = k[g[i]]; } } }
  return o;
}

/** 한 사람의 관절 기록을 다듬는다: 한 장면만 튄 관절을 되돌리고, 잠깐 빈 관절을 잇고, 떨림을 줄인다. s: [{t,k}] */
export function polish(s) {
  if (s.length < 5) return s; const N = s[0].k.length, O = s.map((q) => ({ ...q, k: q.k.map((p) => p.slice()) })), gap = 0.2;
  const tor = s.map(({ k }) => hyp((k[11][0] + k[12][0] - k[23][0] - k[24][0]) / 2, (k[11][1] + k[12][1] - k[23][1] - k[24][1]) / 2)).sort((a, b) => a - b)[s.length >> 1] || 100; let spike = 0, fill = 0, n = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 1; i < s.length - 1; i++) { const a = O[i - 1], b = O[i], c = O[i + 1]; if (c.t - a.t > gap) continue; const pa = a.k[j], pb = b.k[j], pc = c.k[j]; if (!pa[2] && !pb[2]) continue; n++; const u = (b.t - a.t) / (c.t - a.t), x = pa[0] + (pc[0] - pa[0]) * u, y = pa[1] + (pc[1] - pa[1]) * u, d = hyp(pb[0] - x, pb[1] - y), e = hyp(pa[0] - pc[0], pa[1] - pc[1]); if (pa[2] > 0.4 && pc[2] > 0.4 && (d > 0.35 * tor && d > 1.6 * e || pb[2] < 0.3)) { if (pb[2] < 0.3) fill++; else spike++; b.k[j] = [x, y, Math.min(pa[2], pc[2]) * 0.9]; } }
    const v = O.map((q) => q.k[j]); for (let i = 1; i < s.length - 1; i++) { if (O[i + 1].t - O[i - 1].t > gap) continue; const [a, b, c] = [v[i - 1], v[i], v[i + 1]]; if (Math.min(a[2], b[2], c[2]) < 0.3) continue; const mv = hyp(c[0] - a[0], c[1] - a[1]) / tor, w = mv > 0.25 ? 0.08 : 0.25; O[i].k[j] = [b[0] * (1 - 2 * w) + (a[0] + c[0]) * w, b[1] * (1 - 2 * w) + (a[1] + c[1]) * w, b[2]]; } // 빠른 팔은 덜 다듬어 속도를 지킨다
  }
  O.info = { spike, fill, n, tor }; return O;
}

export const PARTS = [['머리', [0, 7, 8, 33]], ['어깨·팔', [11, 12, 13, 14, 15, 16]], ['골반·무릎', [23, 24, 25, 26]], ['발', [27, 28, 29, 30, 31, 32]]];
/** 관절 믿음 정도. s: [{t,k}] (이어진 기록이면 떨림·뼈 길이도 본다) → {parts:[{name, v, ok, state}], jitter, bone, bad:[{t, why}], score} */
export function reliability(s, expect) {
  if (!s.length) return { n: 0, cover: 0, parts: PARTS.map(([name]) => ({ name, v: 0, ok: 0, state: 'none' })), score: 0, bad: [] };
  const parts = PARTS.map(([name, ix]) => { const a = []; for (const q of s) for (const i of ix) a.push(q.k[i][2]); const ok = a.filter((v) => v > 0.45).length / a.length, v = mean(a); return { name, v, ok, state: ok > 0.8 ? 'good' : ok > 0.45 ? 'part' : 'none' }; });
  const tl = s.map(({ k }) => hyp((k[11][0] + k[12][0] - k[23][0] - k[24][0]) / 2, (k[11][1] + k[12][1] - k[23][1] - k[24][1]) / 2)), tor = tl.slice().sort((a, b) => a - b)[tl.length >> 1] || 1, J = [], bad = [];
  for (let i = 1; i < s.length - 1; i++) { if (s[i + 1].t - s[i - 1].t > 0.2) continue; let m = 0; const d = []; for (const j of [11, 12, 23, 24, 25, 26]) { const [a, b, c] = [s[i - 1].k[j], s[i].k[j], s[i + 1].k[j]]; if (Math.min(a[2], b[2], c[2]) < 0.4) continue; const e = hyp(b[0] - (a[0] + c[0]) / 2, b[1] - (a[1] + c[1]) / 2) / tor; d.push(e); m = Math.max(m, e); } if (d.length) J.push(mean(d)); if (m > 0.3 || tl[i] < 0.5 * tor || tl[i] > 1.6 * tor) bad.push({ t: s[i].t, why: m > 0.3 ? '관절이 튐' : '몸통 길이가 어긋남' }); }
  const vis = s.map((q) => mean([11, 12, 13, 14, 23, 24, 25, 26].map((j) => q.k[j][2]))); s.forEach((q, i) => { if (vis[i] < 0.4) bad.push({ t: q.t, why: '몸이 가려짐' }); }); bad.sort((a, b) => a.t - b.t);
  const B = []; for (const q of bad) { const l = B[B.length - 1]; if (l && q.t - l.e < 1) { l.e = q.t; l.n++; } else B.push({ t: q.t, e: q.t, n: 1, why: q.why }); }
  const jit = J.length ? J.sort((a, b) => a - b)[Math.floor(J.length * 0.5)] : null, cover = expect ? Math.min(1, s.length / expect) : null;
  const score = Math.round(100 * Math.max(0, Math.min(1, (0.15 * parts[0].ok + 0.35 * parts[1].ok + 0.35 * parts[2].ok + 0.15 * parts[3].ok) * (cover == null ? 1 : 0.4 + 0.6 * cover) * (jit == null ? 1 : Math.max(0.5, 1 - 4 * Math.max(0, jit - 0.02))))));
  return { n: s.length, cover, parts, jitter: jit, bad: B, score };
}
