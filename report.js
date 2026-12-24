// 분석 결과를 사진 앱에 넣을 수 있는 이미지로 만든다: 요약 → 관절·공이 그려진 장면 → 바운드·이동 그림 → 상세 보고서.
import { Coach } from './coach.js';
import { wrap } from './film.js';
import { nameOf, coachScenes, seriesOf } from './talk.js';
import { secName } from './doc.js';
const FONT = '-apple-system,"Apple SD Gothic Neo","Pretendard","Noto Sans KR","Malgun Gothic",sans-serif', C = { bg: '#071d49', panel: '#0f2c66', line: '#24458c', ink: '#fff', sub: '#b9cdf5', hot: '#ffb02e', good: '#4ade80', fix: '#ff9f43', why: '#7cc4ff' };
const W = 1080, PH = 1920, M = 54, IN = W - 2 * M, TOP = 118, BOT = 84, LONG = 15000;
const f = (z, w = 500) => `${w} ${z}px ${FONT}`, cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const jpg = (c, q = 0.93) => new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error('이미지를 만들지 못했습니다.')), 'image/jpeg', q));
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, num = (v, d = 0, u = '') => v == null || !Number.isFinite(v) ? '–' : v.toFixed(d) + u;
const SIDE = { FH: '포핸드 ', BH: '백핸드 ' }, KND = { drive: '드라이브', smash: '스매시', block: '블록·쇼트', cut: '커트', push: '짧은 공', knuckle: '너클' }, kind = (m) => (SIDE[m.side] || '') + (KND[m.kind] || '스윙');

/* ---------- 분석 장면: 영상 화면 위에 관절·공·말풍선을 그린 그림. 분석 직후에 만들어 기록과 함께 보관한다 ---------- */
/** 그 랠리가 끝난 뒤 점수. 이름을 함께 적어 자리를 바꾼 뒤에도 헷갈리지 않게 한다 */
function scoreText(R, r, v) { if (!v) return ''; const s = v.sides || { L: 'A', R: 'B' }, A = nameOf(R, r, s.L === 'A' ? 'L' : 'R'), B = nameOf(R, r, s.L === 'A' ? 'R' : 'L'), [ga, gb, a, b] = v.after, low = v.conf < 0.6 ? ' (어림)' : ''; return ga + gb > v.before[0] + v.before[1] ? `게임 끝, 게임 점수 ${A} ${ga}:${gb} ${B}${low}` : `${A} ${a}:${b} ${B}${low}`; }
/** 어느 순간을 담을지: 시합은 승부가 난 공, 레슨은 멈춰 설명하는 스윙 */
function moments(R) {
  const o = R.out, l = R.lesson, st = l?.result?.strokes || [];
  if (o && R.sum) {
    const rl = o.tl.rallies, best = [...new Set([...(o.best || []).map((b) => b.rally ?? b.n ?? b), ...rl.slice().sort((a, b) => (b.strokes || 0) - (a.strokes || 0)).map((r) => r.n)])].slice(0, 5).sort((a, b) => a - b);
    return best.map((n) => { const r = rl.find((q) => q.n === n), qs = r ? R.sum.strokes.filter((q) => q.t >= r.start - 0.2 && q.t <= r.end + 0.3) : [], q = qs[qs.length - 1]; if (!q) return null; const w = o.outcome?.[n]?.[0], line = (o.lines || []).find((z) => z.rally === n && !z.replay), v = o.tl.score?.rallies?.[n];
      return { t: q.t + 0.04, title: `${n}번 랠리${r.strokes ? ` · ${r.strokes}구` : ''}${w ? ` · ${nameOf(R, r, w)} 득점` : ''}`, sub: [mmss(r.start), q.kmh && !q.est ? `마지막 공 약 ${Math.round(q.kmh)}km/h` : '', scoreText(R, r, v)].filter(Boolean).join(' · '), pts: line ? [['', (line.pieces?.length ? line.pieces.filter((p) => !/^배울 점/.test(p)).slice(0, 3).join(' ') : line.text), '']] : [] }; }).filter(Boolean)
      .concat(coachScenes(R).map((z) => ({ t: z.t, m: z.m, id: z.id, side: z.side, title: `${z.who} 자세 코치 · ${kind(z.m)}`, sub: [z.m.rally != null ? `${z.m.rally}번 랠리${z.m.order ? ` ${z.m.order}구` : ''}` : '', mmss(z.t), z.m.racket_speed ? `라켓 약 ${z.m.racket_speed.toFixed(1)}m/s` : ''].filter(Boolean).join(' · '), marks: z.pts, pts: z.pts.map((q) => [q.title, q.text, q.type]) }))); // 레슨처럼 몸 부위 번호와 힘 전달 그림
  }
  const P = (l?.pauses || []).filter((p) => p[2]?.length).slice(0, 4);
  if (P.length) return P.map(([m, , pts]) => ({ t: m.t, m, title: `${m.n}번 스윙 · ${kind(m)}`, sub: [mmss(m.t), m.racket_speed ? `라켓 약 ${m.racket_speed.toFixed(1)}m/s` : ''].filter(Boolean).join(' · '), marks: pts, pts: pts.map((z) => [z.title, z.text, z.type]) }));
  if (st.length) return [...st].sort((a, b) => (b.racket_speed || 0) - (a.racket_speed || 0)).slice(0, 3).sort((a, b) => a.t - b.t).map((m) => ({ t: m.t, m, title: `${m.n ?? ''}번 스윙 · ${kind(m)}`, sub: mmss(m.t), pts: m.say || m.cue ? [['', m.say || m.cue, '']] : [] }));
  return R.segs.slice(0, 3).map(([a, b]) => ({ t: (a + b) / 2, title: `${mmss((a + b) / 2)} 장면`, sub: '', pts: [] }));
}
/** ctx: {frames(a, b, fps), S, paint(x, t, u, opts), box(t) → 레슨생 상자, between} → [{buf, w, h, title, sub, pts, panel}] */
export async function shots(R, ctx) {
  const raw = R.lesson?.result && !R.out ? Object.values(R.sum ? R.sum.raw : { P: R.person?.series })[0] : null, coach0 = raw?.length ? Coach(raw, R.lesson, '', ctx.between) : null, CO = {}, out = [], w = 1440, h = Math.round(w * Math.min(0.8, Math.max(0.5625, R.H / R.W)));
  for (const s of moments(R)) {
    let fr = null; for await (const q of ctx.frames(Math.max(0, s.t - 0.001), s.t + 0.25, 60)) { fr = q; const coach = s.id ? (CO[s.id] ||= Coach(seriesOf(R, s.id), R.out.coach[s.id], '', ctx.between)) : coach0, c = cv(w, h), x = c.getContext('2d', { alpha: false }), b = coach && ctx.box(s.t, s.side); let k = Math.max(w / R.W, h / R.H), cx = R.W / 2, cy = R.H / 2;
      if (b) { k = Math.max(k, Math.min(k * 2.2, 0.66 * h / b.h)); const side = b.x + b.w / 2 < R.W / 2 ? 1 : -1; cx = b.x + b.w / 2 + side * 0.2 * w / k; cy = b.y + b.h / 2; } const ox = Math.max(w - R.W * k, Math.min(0, w / 2 - cx * k)), oy = Math.max(h - R.H * k, Math.min(0, h / 2 - cy * k));
      x.setTransform(k, 0, 0, k, ox, oy); fr.draw(x, 0, 0, R.W * ctx.S, R.H * ctx.S, R.W, R.H); ctx.paint(x, fr.t, 1.9 * w / 1920 / k * 1.5, { pose: coach ? 0 : 1, ball: 1, land: 1, speed: 1, trail: 0.7 }); x.setTransform(1, 0, 0, 1, 0, 0);
      if (coach) coach.draw(x, { at: ([a, d]) => [a * k + ox, d * k + oy], X: 0, Y: 0, W: w, H: h, S: h / 1080, ts: 1.9, small: true, bare: true }, fr.t, s.marks ? { mode: 'still', pts: s.marks.map((z, i) => ({ ...z, text: '', num: i + 1, age: 9 })) } : {});
      let panel = null; if (coach && s.m && (s.m.chain || s.m.upper_rot != null)) { const z = w / 2 / 330, p = cv(w, 232 * z); coach.panels(p.getContext('2d'), 0, 0, w / 2 - 6 * z, z, s.m, 1e9, true); panel = { buf: await (await new Promise((ok) => p.toBlob(ok, 'image/png'))).arrayBuffer(), w: p.width, h: p.height }; p.width = 0; }
      out.push({ buf: await (await jpg(c, 0.88)).arrayBuffer(), w, h, title: s.title, sub: s.sub, pts: s.pts, panel }); c.width = 0; break; }
  }
  return out;
}

/* ---------- 쪽 만들기: 조각 [{h, draw(x, y), kn(다음 조각과 붙임)}]을 차례로 채운다 ---------- */
const ruler = cv(8, 8).getContext('2d');
const linesOf = (t, w, z, wt = 500) => { ruler.font = f(z, wt); return wrap(ruler, String(t ?? ''), w); };
const put = (x, t, a, y, z, c = C.ink, wt = 500, al = 'left') => { x.font = f(z, wt); x.textAlign = al; x.textBaseline = 'middle'; x.fillStyle = c; x.fillText(t, a, y); };
const rr = (x, a, b, w, h, r, c) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fillStyle = c; x.fill(); };
const gap = (h) => ({ h, gap: 1, draw() {} });
function para(t, { z = 33, c = C.ink, w = IN, dx = 0, wt = 500, lh = 1.45, bullet = 0, after = 16 } = {}) { const L = linesOf(t, w - dx, z, wt), H = z * lh; return [...L.map((l, i) => ({ h: H, kn: L.length > 1 && (!i || i === L.length - 2), draw(x, y) { if (bullet && !i) { x.beginPath(); x.arc(M + dx - 20, y + H / 2, 6, 0, 7); x.fillStyle = C.hot; x.fill(); } put(x, l, M + dx, y + H / 2, z, c, wt); } })), gap(after)]; }
const head = (t) => [gap(26), { h: 78, kn: 1, draw(x, y) { rr(x, M, y + 14, 8, 44, 4, C.hot); let z = 44; while (z > 26 && (x.font = f(z, 800), x.measureText(t).width > IN - 30)) z -= 2; put(x, t, M + 26, y + 37, z, C.ink, 800); } }];
const sub = (t) => [gap(8), { h: 56, kn: 1, draw(x, y) { put(x, t, M, y + 28, 34, C.hot, 700); } }];
function pic(im, w, h, { r = 18, bg } = {}) { const H = Math.round(IN * h / w); return [{ h: H, kn: 1, draw(x, y) { x.save(); x.beginPath(); x.roundRect(M, y, IN, H, r); x.clip(); if (bg) { x.fillStyle = bg; x.fillRect(M, y, IN, H); } x.drawImage(im, M, y, IN, H); x.restore(); } }, gap(14)]; }
function kv(d) { const o = [], cw = (IN - 16) / 2; for (let i = 0; i < d.length; i += 2) { const row = d.slice(i, i + 2).map(([k, v]) => ({ k, L: linesOf(v ?? '–', cw - 44, 36, 700) })), H = 62 + Math.max(...row.map((q) => q.L.length)) * 46 + 14; o.push({ h: H + 12, draw(x, y) { row.forEach((q, j) => { const a = M + j * (cw + 16); rr(x, a, y, cw, H, 14, C.panel); put(x, q.k, a + 22, y + 34, 27, C.sub); q.L.forEach((l, n) => put(x, l, a + 22, y + 82 + n * 46, 36, C.ink, 700)); }); } }); } return [...o, gap(8)]; }
function bars(d) { const n = d.items?.length || 0; return [...(d.items || []).flatMap((i, j) => { const v = i.value == null ? 0 : Math.max(0, Math.min(1, i.value / (i.max || 100))), t = String(i.text ?? i.value ?? '–'); return [{ h: 70, kn: n <= 8 ? j < n - 1 : !j || j === n - 2, draw(x, y) { put(x, i.label, M, y + 18, 29, C.sub); put(x, t, W - M, y + 18, 30, C.ink, 700, 'right'); rr(x, M, y + 42, IN, 16, 8, '#04122f'); if (v) rr(x, M, y + 42, Math.max(16, IN * v), 16, 8, C.hot); if (i.goal != null) { x.fillStyle = '#fff'; x.fillRect(M + IN * Math.min(1, i.goal / (i.max || 100)) - 2, y + 36, 4, 28); } } }]; }), gap(14)]; }
function table(d) {
  let hd = (d.head || []).map(String), rows = (d.rows || []).map((r) => r.map((v) => v === 'ok' ? '정상' : String(v ?? '–'))), al = d.align || [];
  if (hd.length > 5) return Array.from({ length: Math.ceil(rows.length / 3) }, (_, i) => rows.slice(3 * i, 3 * i + 3)).flatMap((g) => table({ head: [hd[0], ...g.map((r) => r[0])], rows: hd.slice(1).map((h, j) => [h, ...g.map((r) => r[j + 1])]), align: ['l', ...g.map(() => 'r')] })); // 휴대폰 폭에 맞게 가로·세로를 바꾼다
  const z = 29, pad = 14, n = hd.length, nat = hd.map((h, i) => { ruler.font = f(z, 700); return Math.max(...[h, ...rows.map((r) => r[i] ?? '')].map((t) => ruler.measureText(t).width)) + 2 * pad; }); let sum = nat.reduce((a, b) => a + b, 0), ws = nat;
  if (sum > IN) { let lo = 60, hi = IN; for (let i = 0; i < 24; i++) { const c = (lo + hi) / 2; if (nat.reduce((a, b) => a + Math.min(b, c), 0) > IN) hi = c; else lo = c; } ws = nat.map((b) => Math.min(b, lo)); } sum = ws.reduce((a, b) => a + b, 0); ws = ws.map((w) => w + (IN - sum) / n);
  const last = rows.length - 1, line = (r, hdr, k) => { const L = r.map((t, i) => linesOf(t, ws[i] - 2 * pad + 1, z, hdr || !i ? 700 : 500)), H = Math.max(...L.map((q) => q.length)) * 40 + 18; return { h: H, kn: hdr || (last < 9 ? k < last : k < 2 || k === last - 1), draw(x, y) { if (hdr) rr(x, M, y, IN, H, 10, '#1a3f8a'); else if (k % 2) rr(x, M, y, IN, H, 6, 'rgba(255,255,255,.045)'); let a = M; L.forEach((q, i) => { const R = al[i] === 'r', y0 = y + H / 2 - (q.length - 1) * 20; q.forEach((l, j) => put(x, l, R ? a + ws[i] - pad : a + pad, y0 + j * 40, z, hdr ? C.sub : C.ink, hdr || !i ? 700 : 500, R ? 'right' : 'left')); a += ws[i]; }); } }; };
  const h0 = line(hd, true, 0); const all = rows.map((r, i) => ({ ...line(r, false, i), top: h0 })); if (all.reduce((v, q) => v + q.h, 0) > 640) all.forEach((q, i) => { q.kn = !i || i === last - 1; }); return [h0, ...all, gap(20)]; // top: 표가 다음 쪽으로 넘어가면 다시 그릴 제목 줄
}
function call([type, h, t]) { const c = { good: C.good, fix: C.fix, warn: C.fix, bad: C.fix, why: C.why }[type] || C.hot, A = linesOf(h, IN - 56, 33, 800), B = linesOf(t, IN - 56, 30), H = 22 + A.length * 46 + (B.length ? 6 + B.length * 43 : 0) + 18; return [{ h: H, draw(x, y) { rr(x, M, y, IN, H, 14, C.panel); rr(x, M, y, 8, H, 4, c); A.forEach((l, i) => put(x, l, M + 32, y + 22 + 23 + i * 46, 33, c, 800)); B.forEach((l, i) => put(x, l, M + 32, y + 28 + A.length * 46 + 21 + i * 43, 30)); } }, gap(12)]; }
function block([k, d]) { if (k === 'kv') return kv(d); if (k === 'p') return para(d, { z: 31 }); if (k === 'note') return para(d, { z: 26, c: C.sub }); if (k === 'bars') return bars(d); if (k === 'table') return table(d); if (k === 'list') return d.flatMap((t) => para(t, { z: 31, dx: 32, bullet: 1, after: 10 })); if (k === 'callouts') return d.flatMap(call); if (k === 'h' || k === 'h3') return sub(d); return []; }

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('그림을 읽지 못했습니다.')); i.src = src; });
const pictured = async (buf, type) => { const u = URL.createObjectURL(new Blob([buf], { type })); try { const i = await load(u); await i.decode?.().catch(() => {}); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 60000); } };
const svg = (s, w, h) => load('data:image/svg+xml,' + encodeURIComponent(s.replace('<svg ', `<svg width="${w}" height="${h}" `)));
const BASE = /방법과 한계|관절 모델과 측정|참고한 이론/;
export const PARTS = (R) => [['sum', '요약'], ['shot', '분석 장면'], ...(R.sum ? [['map', '바운드·이동 그림']] : []), ...((R.out || R.lesson)?.doc ? [['doc', '상세 보고서']] : []), ...(['L', 'R'].some((h) => R.out?.coach?.[h]?.result?.strokes?.length) ? [['coach', '선수별 자세 코칭']] : []), ...(R.out?.lines?.length ? [['say', '랠리별 해설']] : R.lesson?.result?.strokes?.length ? [['say', '스윙별 설명']] : []), ...((R.out || R.lesson)?.doc?.sections?.some((s) => BASE.test(s.title)) ? [['base', '분석 기준']] : [])];

/** ctx: {title, when, says[], sides[], land, move(svg 글), color(h), ch} */
async function pieces(R, on, S, ctx) {
  const I = [], s = R.sum, p = R.person, P = s?.players, o = R.out, l = R.lesson, doc = (o || l)?.doc, les = R.mode === 'lesson' || !!R.stu, hs = ctx.sides, N = (h) => R.names?.[h] || '', ims = [];
  if (on.shot || on.sum) for (const q of S) ims.push({ ...q, im: await pictured(q.buf, 'image/jpeg'), pn: q.panel && await pictured(q.panel.buf, 'image/png') });
  if (on.sum) {
    const T = linesOf(ctx.title, IN, 60, 800); T.forEach((t) => I.push({ h: 76, kn: 1, draw(x, y) { put(x, t, M, y + 38, 60, C.ink, 800); } })); I.push(...para([ctx.when, R.info?.event, R.info?.round].filter(Boolean).join(' · '), { z: 30, c: C.sub, after: 18 })); if (ims[0]) I.push(...pic(ims[0].im, ims[0].w, ims[0].h));
    const fn = o?.tl?.score?.summary?.final, kp = s ? [[s.rallies.length, les ? '연속 타구 수' : '랠리 수'], [num(s.hitsMean, 1), '평균 타수'], [s.hitsMax, '가장 긴 타수']] : [[p?.swings?.length ?? 0, '스윙 수(추정)'], [p?.dur ? Math.round((p.swings?.length || 0) / p.dur * 60) : '–', '1분당 스윙'], [num(p?.lateral, 0, 'm'), '좌우 이동']];
    I.push({ h: 158, draw(x, y) { kp.forEach(([v, n], i) => { const w = IN / 3, a = M + i * w; put(x, String(v), a, y + 58, 84, C.hot, 800); put(x, n, a, y + 124, 29, C.sub); }); } }, gap(12)); if (fn && o) I.push(...kv([['점수(' + N('L') + ' : ' + N('R') + ')', `${fn[2]} : ${fn[3]}`], ['게임', `${fn[0]} : ${fn[1]}`]]));
    for (const t of ctx.says) I.push(...para(t, { dx: 32, bullet: 1, after: 10 }));
    if (s) I.push(...table({ head: ['', ...hs.map(N)], align: ['l', 'r', 'r'], rows: [...(R.stu ? [['친 공(궤적으로 확인)', String(Math.max(s.hits?.length || 0, P[R.stu].strokes))], ['스윙 수(추정)', String(R.swing?.swings?.length ?? '–')]] : [['친 공', ...hs.map((h) => P[h].strokes)], ['그중 서브', ...hs.map((h) => P[h].serves)]]), ['공 속도 중간값', ...hs.map((h) => P[h].speed ? Math.round(P[h].speed.med) + 'km/h' : '–')], ['가장 빠른 공', ...hs.map((h) => P[h].speed ? Math.round(P[h].speed.max) + 'km/h' : '–')], ['무릎 각도(펴면 180°)', ...hs.map((h) => num(P[h].knee || null, 0, '°'))], ['상체 숙임', ...hs.map((h) => num(P[h].lean || null, 0, '°'))]] }));
    else if (p?.ok) I.push(...table({ head: ['항목', '값'], align: ['l', 'r'], rows: [['라켓 든 손(추정)', p.hand || '–'], ['무릎 각도(펴면 180°)', num(p.knee || null, 0, '°')], ['상체 숙임', num(p.lean || null, 0, '°')], ['발 너비(상체 길이 대비)', num(p.stance || null, 1, '배')], ['스윙 때 손 속도', num(p.swingV || null, 1, 'm/s')]] }));
  }
  if (on.shot && ims.length) { I.push(...head('분석 장면')); for (const q of ims) { const cap = [...sub(q.title), ...(q.sub ? para(q.sub, { z: 27, c: C.sub, after: 10 }) : [])].map((z) => ({ ...z, kn: 1 })); I.push(...cap, ...pic(q.im, q.w, q.h)); q.pts.forEach(([h, t, ty], i) => I.push(...(h ? call([ty, `${i + 1}. ${h}`, t]) : para(t, { z: 31 })))); if (q.pn) I.push(...pic(q.pn, q.panel.w, q.panel.h)); I.push(gap(18)); } }
  if (on.map && s) {
    const key = hs.map((h) => [N(h), ctx.color(h)]), legend = { h: 54, draw(x, y) { let a = M; const K = R.stu ? [['레슨생이 친 공', ctx.color(R.stu)], ['받은 공', '#dfe9ff']] : key; for (const [n, c] of K) { x.beginPath(); x.arc(a + 13, y + 24, 13, 0, 7); x.fillStyle = c; x.fill(); put(x, n, a + 38, y + 25, 29); a += 38 + x.measureText(n).width + 44; } } };
    I.push(...head('바운드 위치'), ...pic(await svg(ctx.land, 1520, 960), 1520, 960, { bg: '#0b2558' }), legend, ...para('공이 탁구대에 떨어진 자리입니다. 아래쪽이 카메라와 가까운 쪽입니다.', { z: 26, c: C.sub }));
    I.push(...head(les ? '이동' : '선수 이동'), ...pic(await svg(ctx.move, 1602, 786), 1602, 786, { bg: '#0b2558' }), ...table({ head: ['', ...hs.map(N)], align: ['l', 'r', 'r'], rows: [['좌우 이동 거리', ...hs.map((h) => P[h].ok ? num(P[h].lateral, 0, 'm') : '–')], ['앞뒤까지 합친 거리', ...hs.map((h) => num(P[h].total, 0, 'm'))], ['움직인 좌우 폭', ...hs.map((h) => P[h].ok ? num(P[h].width, 1, 'm') : '–')], ['탁구대와의 거리', ...hs.map((h) => num(P[h].back, 1, 'm'))]] }));
  }
  const secs = (t) => (doc?.sections || []).filter((q) => BASE.test(q.title) === t).flatMap((q) => [...head(secName(q.title)), ...q.blocks.flatMap(block)]);
  if (on.coach && o?.coach) { I.push(...head('선수별 자세 코칭'), ...para('레슨 분석과 같은 방법으로, 랠리 중에 공을 친 스윙만 골라 봤습니다. 카메라 방향과 가려짐에 따라 달라지는 어림값입니다.', { z: 26, c: C.sub }));
    for (const h of ['L', 'R']) { const L = o.coach[h], st = L?.result?.strokes || [], rp = L?.report || {}; if (!L) continue; I.push(...sub(L.name || N(h))); if (L.none || !st.length) { I.push(...para(L.none || '자세 코칭을 만들지 못했습니다.', { z: 28, c: C.sub })); continue; }
      const kinds = Object.entries(rp.kinds || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${n}개`).join(', '); I.push(...para(`랠리 중의 스윙 ${st.length}개${kinds ? ` (${kinds})` : ''}`, { z: 29, c: C.sub, after: 10 }));
      if (rp.good?.length) I.push(...call(['good', '잘한 점', rp.good.slice(0, 3).map((q) => q.text).join(' ')])); for (const q of (rp.fix || []).slice(0, 3)) I.push(...call(['fix', q.text, q.drill ? '연습: ' + q.drill : '']));
      if (L.goals?.length) I.push(...para('다음 목표: ' + L.goals.slice(0, 3).map((g) => g.text).join(' / '), { z: 30, after: 14 })); } }
  if (on.doc) I.push(...secs(false));
  if (on.say) { if (o?.lines) I.push(...head('랠리별 해설'), ...o.lines.filter((q) => !q.replay && q.text).flatMap((q) => call(['', `${q.rally != null ? q.rally + '번 랠리 · ' : ''}${mmss(q.t)}`, q.text]))); else I.push(...head('스윙별 설명'), ...(l?.result?.strokes || []).flatMap((m, i) => call(['', `${m.n ?? i + 1}번 스윙 · ${kind(m)} · ${mmss(m.t)}`, m.say || m.cue || '']))); }
  if (on.base) I.push(...secs(true)); return I;
}
/** 조각을 쪽으로 나눈다. 제목만 아래에 남지 않게 붙임 표시(kn)를 지키고, 이어지는 표에는 제목 줄을 다시 넣는다 */
function split(I, room) { const pg = [[]]; let y = 0; const next = (q) => { pg.push([]); y = 0; if (q.top) { pg[pg.length - 1].push([q.top, 0]); y = q.top.h; } }; for (let i = 0; i < I.length;) { let j = i, h = 0; do { h += I[j].h; } while (I[j++].kn && j < I.length); if (y + h > room && y > 0) next(I[i]); for (; i < j; i++) { const q = I[i]; if (q.gap && !y) continue; if (y + q.h > room && y > 0) next(q); pg[pg.length - 1].push([q, y]); y += q.h; } } return pg.filter((p) => p.length); }
/** → [{blob, w, h}] */
export async function images(R, on, S, ctx, say = () => {}, stopped = () => false) {
  const I = await pieces(R, on, S, ctx), long = !!on.long, pg = split(I, (long ? LONG : PH) - TOP - BOT), out = [];
  for (const [n, list] of pg.entries()) {
    if (stopped()) return null; say(n + 1, pg.length); const end = list[list.length - 1], c = cv(W, long ? TOP + end[1] + end[0].h + BOT : PH), x = c.getContext('2d', { alpha: false }); x.fillStyle = C.bg; x.fillRect(0, 0, c.width, c.height);
    put(x, '탁구 분석 결과', M, 58, 28, C.hot, 700); put(x, ctx.title + ' · ' + ctx.when, W - M, 58, 26, C.sub, 500, 'right'); x.fillStyle = C.line; x.fillRect(M, 90, IN, 2);
    for (const [q, y] of list) q.draw(x, TOP + y); put(x, '카메라 한 대 영상으로 추정한 값입니다.', M, c.height - 40, 23, C.sub); put(x, `${ctx.ch}   ${n + 1} / ${pg.length}`, W - M, c.height - 40, 25, C.sub, 600, 'right');
    out.push({ blob: await jpg(c), w: c.width, h: c.height }); c.width = c.height = 0; await new Promise((r) => setTimeout(r));
  }
  return out;
}
