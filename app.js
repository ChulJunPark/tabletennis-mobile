import * as E from './engine.js';
import { openSource } from './source.js';
import { initPose, findPeople, poseKind } from './pose.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem('ttm_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('ttm_' + k) : localStorage.setItem('ttm_' + k, JSON.stringify(v)); } catch {} } };
const mmss = (t, d = 0) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(d).padStart(d ? 3 + d : 2, '0'); };
const n1 = (v, d = 1) => v == null || !Number.isFinite(v) ? '–' : v.toFixed(d);
const pause = () => new Promise((r) => setTimeout(r, 0));
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
function sheet(html, bind) { $('#sheetc').innerHTML = html; $('#sheet').hidden = false; bind?.($('#sheetc')); }
$('#sheet').onclick = (e) => { if (e.target.id === 'sheet') e.target.hidden = true; };
const closeSheet = () => { $('#sheet').hidden = true; };

const A = { file: null, url: '', src: null, W: 0, H: 0, S: 1, segs: [], cur: 0, mode: 'match', pts: null, net: {}, turn: false, ord: null, box: null, R: null, stop: false, busy: false };
const TT = { home: '탁구 간단 분석', range: '분석 구간', table: '탁구대 지정', run: '분석 중', res: '분석 결과' };
let step = 'home';
function show(s) { step = s; for (const k in TT) $('#s-' + k).hidden = k !== s; $('#ttl').textContent = TT[s]; $('#back').hidden = s === 'home' || s === 'run'; vid.pause(); $('#rv').pause(); scrollTo(0, 0); if (s === 'home') recents(); if (s === 'table') tableOpen(); if (s === 'range') requestAnimationFrame(drawSegs); }
$('#back').onclick = () => show(step === 'range' ? 'home' : step === 'table' ? 'range' : A.R?.old ? 'home' : 'table');
const vid = $('#vid');

/* ---------- 1. 영상 고르기 ---------- */
$('#file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); };
async function openFile(f) {
  toast('영상을 여는 중입니다…');
  if (A.url) URL.revokeObjectURL(A.url);
  Object.assign(A, { file: f, url: URL.createObjectURL(f), pts: null, net: {}, turn: false, box: null, R: null, cur: 0 });
  vid.src = A.url; $('#rv').src = A.url; vid.load();
  try { A.src = await openSource(f, vid); } catch (err) { toast('이 영상은 열 수 없습니다. ' + (err.message || '')); return; }
  const s = A.src, k = Math.min(1, 1920 / Math.max(s.w, s.h)); A.W = Math.round(s.w * k); A.H = Math.round(s.h * k); A.S = s.w / A.W;
  A.segs = [[0, Math.min(s.dur, 60)]];
  $('#vmeta').textContent = `${s.w}×${s.h}, 초당 ${Math.round(s.fps)}프레임, 길이 ${mmss(s.dur)}`;
  const w = []; if (Math.min(s.w, s.h) < 1000) w.push('화질이 1080p보다 낮아 공을 놓칠 수 있습니다. 사진 선택 화면의 옵션에서 원본(현재) 형식을 고르거나, 파일 앱에 저장한 원본을 골라 보세요.'); if (s.fps < 45) w.push('초당 30프레임 영상은 빠른 공이 길게 번져 속도가 덜 정확합니다.'); if (s.kind === 'video') w.push('이 영상은 느린 방식으로 읽습니다. 시간이 더 걸립니다.');
  A.note = w.join(' '); show('range'); thumbs();
}
async function thumbs() { // 시간 막대에 작은 화면을 깐다
  const c = $('#tlc'), v = document.createElement('video'), url = A.url; v.muted = true; v.playsInline = true; v.src = url; v.preload = 'auto';
  const n = 8; c.width = 960; c.height = 116; const x = c.getContext('2d'); x.clearRect(0, 0, 960, 116);
  try { await new Promise((r, j) => { v.onloadeddata = r; v.onerror = j; setTimeout(j, 6000); }); for (let i = 0; i < n && url === A.url; i++) { await new Promise((r) => { v.onseeked = r; setTimeout(r, 1500); v.currentTime = Math.min(A.src.dur - 0.1, (i + 0.5) / n * A.src.dur); }); const w = 960 / n, r = Math.max(w / v.videoWidth, 116 / v.videoHeight), sw = w / r, sh = 116 / r; x.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, i * w, 0, w, 116); } } catch {}
  v.removeAttribute('src'); v.load();
}

/* ---------- 2. 구간 ---------- */
const clampT = (t) => Math.max(0, Math.min(A.src.dur, t));
const total = () => A.segs.reduce((s, [a, b]) => s + b - a, 0);
function seek(t) { vid.currentTime = Math.min(clampT(t), Math.max(0, A.src.dur - 0.05)); posLine(clampT(t)); }
function posLine(t) { $('#tlp').style.left = t / A.src.dur * 100 + '%'; }
function drawSegs() {
  const d = A.src.dur; $('#tlr').innerHTML = A.segs.map(([a, b], i) => `<div data-i="${i}" class="${i === A.cur ? 'on' : ''}" style="left:${a / d * 100}%;width:${(b - a) / d * 100}%">${i === A.cur ? '<b data-h="0"></b><b data-h="1"></b>' : ''}</div>`).join('');
  $('#segs').innerHTML = A.segs.map(([a, b], i) => `<div class="sg ${i === A.cur ? 'on' : ''}" data-i="${i}"><span>${i + 1}번 구간 ${mmss(a, 1)} ~ ${mmss(b, 1)} (${Math.round(b - a)}초)</span><button data-p="${i}">보기</button>${A.segs.length > 1 ? `<button data-x="${i}">지우기</button>` : ''}</div>`).join('');
  const T = total(), r = LS.get('rate', null); // rate: 이 휴대폰에서 영상 1초를 분석하는 데 걸린 시간(초)
  $('#rhint').textContent = `분석할 길이 ${mmss(T)}.` + (r ? ` 지난 분석 속도로는 약 ${T * r < 60 ? Math.max(5, Math.round(T * r / 5) * 5) + '초' : Math.round(T * r / 60) + '분'} 걸립니다.` : ' 처음에는 1~2분 구간으로 속도를 확인해 보세요.') + (T > 600 ? ' 10분이 넘으면 휴대폰이 뜨거워질 수 있으니 나눠서 분석하세요.' : '') + (A.note ? ' ' + A.note : '');
}
vid.ontimeupdate = () => { if (step !== 'range') return; posLine(vid.currentTime); const s = A.segs[A.cur]; if (A.prev && vid.currentTime >= s[1]) { vid.pause(); A.prev = false; } };
vid.onplay = vid.onpause = () => { $('#play').textContent = vid.paused ? '재생' : '멈춤'; };
$('#play').onclick = () => { A.prev = false; vid.paused ? vid.play() : vid.pause(); };
$('#rb').onclick = () => seek(vid.currentTime - 1); $('#rf').onclick = () => seek(vid.currentTime + 1);
$('#mIn').onclick = () => { const s = A.segs[A.cur], t = clampT(vid.currentTime); s[0] = Math.min(t, A.src.dur - 1); if (s[1] < s[0] + 1) s[1] = Math.min(A.src.dur, s[0] + 60); drawSegs(); };
$('#mOut').onclick = () => { const s = A.segs[A.cur], t = clampT(vid.currentTime); s[1] = Math.max(t, 1); if (s[0] > s[1] - 1) s[0] = Math.max(0, s[1] - 60); drawSegs(); };
$('#addSeg').onclick = () => { const last = Math.max(...A.segs.map((s) => s[1])), a = vid.currentTime > last ? vid.currentTime : last; if (a > A.src.dur - 1) { toast('뒤쪽에 남은 영상이 없습니다. 재생 위치를 옮기거나 구간을 줄여 주세요.'); return; } A.segs.push([a, Math.min(A.src.dur, a + 30)]); A.cur = A.segs.length - 1; seek(a); drawSegs(); };
$('#allSeg').onclick = () => { A.segs = [[0, A.src.dur]]; A.cur = 0; drawSegs(); };
$('#segs').onclick = (e) => { const d = e.target.dataset; if (d.x) { A.segs.splice(+d.x, 1); A.cur = Math.min(A.cur, A.segs.length - 1); } else if (d.p) { A.cur = +d.p; seek(A.segs[A.cur][0]); A.prev = true; vid.play(); } else { const r = e.target.closest('.sg'); if (!r) return; A.cur = +r.dataset.i; seek(A.segs[A.cur][0]); } drawSegs(); };
{ // 시간 막대 끌기: 손잡이는 구간 끝, 나머지는 재생 위치
  let drag = null; const tl = $('#tl'), at = (e) => { const r = tl.getBoundingClientRect(); return clampT((e.clientX - r.left) / r.width * A.src.dur); };
  tl.onpointerdown = (e) => { tl.setPointerCapture(e.pointerId); vid.pause(); const t = at(e), s = A.segs[A.cur], w = 24 / tl.clientWidth * A.src.dur, da = Math.abs(t - s[0]), db = Math.abs(t - s[1]); drag = Math.min(da, db) < w ? (da < db ? 0 : 1) : 2; if (drag === 2) { const i = A.segs.findIndex(([a, b]) => t >= a && t <= b); if (i >= 0 && i !== A.cur) { A.cur = i; drawSegs(); } seek(t); } };
  tl.onpointermove = (e) => { if (drag == null) return; const t = at(e), s = A.segs[A.cur]; if (drag === 0) s[0] = Math.min(t, s[1] - 1); if (drag === 1) s[1] = Math.max(t, s[0] + 1); if (drag < 2) drawSegs(); seek(drag < 2 ? s[drag] : t); };
  tl.onpointerup = tl.onpointercancel = () => { drag = null; };
}
$('#toTable').onclick = () => { // 겹친 구간은 하나로 합친다
  A.segs.sort((a, b) => a[0] - b[0]); const o = []; for (const s of A.segs) { const l = o[o.length - 1]; if (l && s[0] <= l[1] + 0.05) l[1] = Math.max(l[1], s[1]); else o.push(s.slice()); } A.segs = o; A.cur = 0; show('table');
};

/* ---------- 3. 탁구대 ---------- */
const tc = $('#tc'), tx = tc.getContext('2d'), still = document.createElement('canvas');
async function tableOpen() {
  const t = A.segs[0][0] + Math.min(0.5, (A.segs[0][1] - A.segs[0][0]) / 2);
  still.width = A.W; still.height = A.H;
  await new Promise((r) => { const f = () => { vid.removeEventListener('seeked', f); r(); }; vid.addEventListener('seeked', f); vid.currentTime = t; setTimeout(f, 2500); });
  still.getContext('2d').drawImage(vid, 0, 0, A.W, A.H);
  if (!A.pts) resetPts(); $('#nL').value ||= LS.get('nL', ''); $('#nR').value ||= LS.get('nR', ''); setMode(A.mode);
}
function resetPts() { let g = findTable(); if (g) { const o = E.orderCorners(g, A.W, A.H, false), xs = g.map((p) => p[0]), ys = g.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys); if (!o?.cal || o.cal.err > 25 * A.W / 1920 || o.cal.cam[2] < 0.1 || w < 0.12 * A.W || h > 0.45 * A.H || ys.reduce((a, b) => a + b) / 4 < 0.33 * A.H) g = null; } A.auto = !!g; A.pts = g || [[0.3, 0.62], [0.4, 0.47], [0.62, 0.47], [0.72, 0.62]].map(([x, y]) => [x * A.W, y * A.H]); A.net = {}; A.turn = false; A.box ||= [[A.W * 0.35, A.H * 0.15], [A.W * 0.65, A.H * 0.92]]; }
/** 파란(또는 초록) 탁구대 윗면을 색으로 찾아 네 모서리를 어림한다. 화면 가운데에 가까운 큰 덩어리 하나만 본다. */
function findTable() {
  const w = 320, h = Math.round(320 * A.H / A.W), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(still, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); let best = null;
  for (let i = 0; i < w * h; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx > 50 && mx - mn > 0.35 * mx && r < 0.75 * mx && (b === mx || g === mx)) m[i] = 1; }
  for (let s = 0; s < w * h; s++) {
    if (m[s] !== 1) continue; const st = [s], P = []; m[s] = 2;
    while (st.length) { const i = st.pop(); P.push(i); const X = i % w; for (const j of [i - w, i + w, X ? i - 1 : -1, X < w - 1 ? i + 1 : -1]) if (j >= 0 && j < w * h && m[j] === 1) { m[j] = 2; st.push(j); } }
    if (P.length < w * h * 0.008) continue;
    const pts = P.map((i) => [i % w, (i / w) | 0]), cx = pts.reduce((a, p) => a + p[0], 0) / P.length, cy = pts.reduce((a, p) => a + p[1], 0) / P.length, q = quad(pts); if (!q) continue;
    const ar = Math.abs(q.reduce((a, p, i) => { const n = q[(i + 1) % 4]; return a + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2, fill = P.length / (ar + 1); if (fill < 0.6 || ar > w * h * 0.35 || q.some((p) => p[0] < 2 || p[0] > w - 3)) continue;
    const sc = ar * Math.exp(-((cx / w - 0.5) ** 2 + (cy / h - 0.55) ** 2) * 8) * fill; if (!best || sc > best.sc) best = { sc, q };
  }
  if (!best) return null; const k = A.W / w; return best.q.map(([a, b]) => [(a + 0.5) * k, (b + 0.5) * k]);
}
function quad(pts) { // 볼록 껍질에서 넓이가 가장 큰 사각형
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (s) => { const o = []; for (const q of s) { while (o.length > 1 && cr(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); } o.pop(); return o; };
  let H = [...half(p), ...half(p.reverse())]; if (H.length < 4) return null; if (H.length > 28) { const k = H.length / 28; H = Array.from({ length: 28 }, (_, i) => H[Math.floor(i * k)]); }
  let b = 0, r = null; const n = H.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) for (let l = k + 1; l < n; l++) { const a = Math.abs(cr(H[i], H[j], H[k])) + Math.abs(cr(H[i], H[k], H[l])); if (a > b) { b = a; r = [H[i], H[j], H[k], H[l]]; } } return r;
}
function setMode(m) { A.mode = m; $$('#mode button').forEach((b) => b.classList.toggle('on', b.dataset.v === m)); const p = m === 'person'; $('#names').hidden = p; $('#turn').hidden = p; $('#thint').textContent = p ? '탁구대가 안 보이는 레슨 영상용입니다. 분석할 사람이 상자 안에 들어오게 두 모서리를 옮기세요. 자세와 스윙만 분석합니다.' : (A.auto ? '탁구대로 보이는 곳에 네 점을 놓아 두었습니다. 윗면 모서리와 다르면 옮기고, ' : '네 점을 탁구대 윗면 모서리로 옮기고 ') + '흰 네트 선이 실제 네트 윗선과 겹치는지 보세요. 어긋나면 네트 양 끝의 작은 점도 맞춥니다.'; solve(); }
$('#mode').onclick = (e) => { if (e.target.dataset.v) setMode(e.target.dataset.v); };
$('#turn').onclick = () => { A.turn = !A.turn; A.net = {}; solve(); }; $('#reset').onclick = () => { resetPts(); solve(); };
function solve() {
  A.ord = null; let w = '';
  if (A.mode !== 'person') {
    const o = E.orderCorners(A.pts, A.W, A.H, A.turn);
    if (o?.cal) { const net = Object.entries(A.net).map(([s, p]) => ({ side: +s, x: p[0], y: p[1] })); if (net.length) o.cal = E.calibrate(o.corners, A.W, A.H, net) || o.cal; A.ord = o; $('#nLl').textContent = o.names.L; $('#nRl').textContent = o.names.R; if (o.cal.err > 14 * A.W / 1920) w = '네 점과 탁구대 모양이 잘 맞지 않습니다. 모서리를 다시 확인하거나 긴 변 바꾸기를 눌러 보세요.'; if (o.cal.cam[2] < 0.05) w = '카메라가 탁구대보다 낮게 계산됩니다. 모서리 위치를 다시 확인해 주세요.'; }
    else w = '네 점으로 탁구대를 계산할 수 없습니다. 모서리를 다시 맞춰 주세요.';
  }
  $('#twarn').textContent = w; $('#run').disabled = A.mode !== 'person' && !A.ord; drawTable();
}
const handles = () => A.mode === 'person' ? A.box.map((p, i) => ({ p, k: 'b' + i })) : [...A.pts.map((p, i) => ({ p, k: 'c' + i })), ...(A.ord ? (() => { const g = E.guideLines(A.ord.cal).net; return [{ p: g[1], k: 'n0', s: 1 }, { p: g[2], k: 'n1', s: 1 }]; })() : [])];
function drawTable(act) {
  const cw = tc.parentNode.clientWidth, dpr = Math.min(3, devicePixelRatio || 1); tc.width = cw * dpr; tc.height = Math.round(cw * A.H / A.W * dpr); const k = tc.width / A.W; A.k = k / dpr; tx.setTransform(k, 0, 0, k, 0, 0); tx.drawImage(still, 0, 0, A.W, A.H); lines(tx, 1 / A.k);
  for (const h of handles()) { const r = (h.s ? 7 : 11) / A.k; tx.beginPath(); tx.arc(h.p[0], h.p[1], r, 0, 7); tx.lineWidth = 2.5 / A.k; tx.strokeStyle = h.s ? '#fff' : '#ffb02e'; tx.stroke(); tx.beginPath(); tx.arc(h.p[0], h.p[1], 1.6 / A.k, 0, 7); tx.fillStyle = '#fff'; tx.fill(); }
  const L = $('#loupe'); L.style.display = act ? 'block' : 'none'; if (act) { const x = L.getContext('2d'), z = 2.6 * k / dpr * 2; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, 240, 240); x.setTransform(z, 0, 0, z, 120 - act[0] * z, 120 - act[1] * z); x.drawImage(still, 0, 0, A.W, A.H); lines(x, 1 / z); x.setTransform(1, 0, 0, 1, 0, 0); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(104, 120); x.lineTo(114, 120); x.moveTo(126, 120); x.lineTo(136, 120); x.moveTo(120, 104); x.lineTo(120, 114); x.moveTo(120, 126); x.lineTo(120, 136); x.stroke(); L.style.left = act[0] * A.k < cw / 2 ? 'auto' : '8px'; L.style.right = act[0] * A.k < cw / 2 ? '8px' : 'auto'; }
}
function lines(x, u) {
  const pl = (p, close, c, w) => { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); if (close) x.closePath(); x.strokeStyle = c; x.lineWidth = w * u; x.stroke(); };
  if (A.mode === 'person') { const [a, b] = A.box; pl([a, [b[0], a[1]], b, [a[0], b[1]]], true, '#ffb02e', 2); return; }
  if (!A.ord) { pl(A.pts, true, '#ffb02e', 2); return; } const g = E.guideLines(A.ord.cal); pl(g.table, true, '#ffb02e', 1.6); pl(g.mid, false, 'rgba(255,255,255,.7)', 1); pl(g.net, false, '#fff', 1.6);
}
{ let h = null, o = null; const at = (e) => { const r = tc.getBoundingClientRect(); return [(e.clientX - r.left) / A.k, (e.clientY - r.top) / A.k]; };
  tc.onpointerdown = (e) => { const p = at(e); let b = null; for (const q of handles()) { const d = Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) * A.k + (q.s ? 6 : 0); if (d < 44 && (!b || d < b.d)) b = { d, q }; } if (!b) return; e.preventDefault(); tc.setPointerCapture(e.pointerId); h = b.q.k; o = { p, s: b.q.p.slice() }; drawTable(o.s); };
  tc.onpointermove = (e) => { if (!h) return; const p = at(e), g = 0.6, q = [Math.max(0, Math.min(A.W, o.s[0] + (p[0] - o.p[0]) * g)), Math.max(0, Math.min(A.H, o.s[1] + (p[1] - o.p[1]) * g))]; if (h[0] === 'c') { A.pts[+h[1]] = q; A.net = {}; } else if (h[0] === 'n') A.net[h[1]] = q; else A.box[+h[1]] = q; solve(); drawTable(q); };
  tc.onpointerup = tc.onpointercancel = () => { h = null; drawTable(); };
}
addEventListener('resize', () => { if (step === 'table') drawTable(); });

/* ---------- 4. 분석 ---------- */
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function bones(x, k, c, w) { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); for (const [a, b] of BONES) if (k[a][2] > 0.4 && k[b][2] > 0.4) { x.moveTo(k[a][0], k[a][1]); x.lineTo(k[b][0], k[b][1]); } x.stroke(); }
$('#stop').onclick = () => { A.stop = true; };
$('#run').onclick = () => { LS.set('nL', $('#nL').value.trim()); LS.set('nR', $('#nR').value.trim()); analyze().catch((e) => { console.error(e); A.busy = false; show('table'); sheet(`<h2>분석하지 못했습니다</h2><p>${esc(e.message || e)}</p><button id="ok">확인</button>`, (c) => { c.querySelector('#ok').onclick = closeSheet; }); }); };
document.addEventListener('visibilitychange', () => { if (document.hidden && A.busy) A.hid = true; else if (A.hid) { A.hid = false; lock(); toast('분석을 이어서 합니다.'); } });
let wl = null; async function lock() { try { wl = await navigator.wakeLock?.request('screen'); } catch {} }
async function analyze() {
  if (A.busy) return; A.busy = true; A.stop = false; show('run'); lock();
  const person = A.mode === 'person', cal = person ? null : A.ord.cal, T = total(), t0 = performance.now(), src = A.src, maxFps = 62, fps = Math.min(src.fps, maxFps), S = A.S, hz = person ? 15 : A.mode === 'lesson' ? 10 : 6;
  const pv = $('#pv'), px = pv.getContext('2d'); pv.width = 960; pv.height = Math.round(960 * A.H / A.W); const pk = 960 / A.W;
  let roi, q = 1, F, bc, bx, scale = 1, zones = {};
  if (!person) { roi = E.ballRoi(cal); scale = E.scaleOf(A.ord.corners); q = Math.min(1, Math.sqrt(1.6e6 / (roi.w * roi.h))); bc = document.createElement('canvas'); bc.width = Math.round(roi.w * q); bc.height = Math.round(roi.h * q); bx = bc.getContext('2d', { willReadFrequently: true, alpha: false }); F = new E.BallFinder(bc.width, bc.height, scale * q); zones = { L: E.playerZone(cal, 'L'), R: E.playerZone(cal, 'R') }; }
  const [ba, bb] = A.box || []; let pbox = person ? { x: Math.min(ba[0], bb[0]), y: Math.min(ba[1], bb[1]), w: Math.abs(ba[0] - bb[0]), h: Math.abs(ba[1] - bb[1]) } : null, hip = pbox && [pbox.x + pbox.w / 2, pbox.y + pbox.h / 2];
  const poses = [], cuts = []; let ready = false, noPose = false, nextPose = -1, done = 0, frames = 0, lastUi = 0, lastPv = 0, ppl = [], tB = 0, tP = 0;
  $('#pt').textContent = '준비 중'; $('#ps').textContent = '자세 인식 파일을 읽고 있습니다. 처음 한 번은 조금 걸립니다.'; $('#pb').style.width = '0';
  for (let si = 0; si < A.segs.length && !A.stop; si++) {
    const [a, b] = A.segs[si]; F?.reset(); if (si) cuts.push((A.segs[si - 1][1] + a) / 2 * fps); nextPose = -1;
    for await (const fr of src.frames(a, b, maxFps)) {
      if (A.stop) break;
      if (!ready) { ready = true; try { await initPose(fr, pbox || zones.L || zones.R, S, LS.get('cpu', false) ? 'CPU' : ''); } catch (e) { if (person) throw e; noPose = true; toast('자세 인식을 시작하지 못해 공만 분석합니다.'); } A.t1 = performance.now(); }
      let t = performance.now();
      if (F) { fr.draw(bx, roi.x * S, roi.y * S, roi.w * S, roi.h * S, bc.width, bc.height); F.push(bx.getImageData(0, 0, bc.width, bc.height).data, fr.t * fps); }
      tB += performance.now() - t; frames++;
      if (!noPose && fr.t >= nextPose) {
        nextPose = Math.max(nextPose + 1 / hz, fr.t + 0.5 / hz); t = performance.now(); ppl = [];
        if (person) {
          const g = { x: Math.max(0, hip[0] - pbox.w * 0.8), y: Math.max(0, hip[1] - pbox.h * 0.75) }; g.w = Math.min(A.W - g.x, pbox.w * 1.6); g.h = Math.min(A.H - g.y, pbox.h * 1.5);
          let m = null; for (const k of findPeople(fr, g, S)) { const c = [(k[23][0] + k[24][0]) / 2, (k[23][1] + k[24][1]) / 2], d = Math.hypot(c[0] - hip[0], c[1] - hip[1]); if (d < pbox.w * 0.9 && (!m || d < m.d)) m = { d, k, c }; }
          if (m) { hip = m.c; ppl.push({ side: 'P', k: m.k }); poses.push({ t: fr.t, k: m.k }); }
        } else { for (const h of 'LR') if (zones[h]) for (const k of findPeople(fr, zones[h], S)) ppl.push({ side: h, k }); poses.push({ t: fr.t, people: ppl }); }
        tP += performance.now() - t;
      }
      const now = performance.now();
      if (now - lastPv > 300) { lastPv = now; fr.draw(px, 0, 0, A.W * S, A.H * S, pv.width, pv.height); px.save(); px.scale(pk, pk); for (const p of ppl) bones(px, p.k, p.side === 'R' ? '#6fe0ff' : '#ffb02e', 4 / pk / 2); if (F) { px.strokeStyle = '#fff'; px.lineWidth = 2 / pk; for (const [, c] of F.res.slice(-10)) if (c.length < 6) for (const p of c) { px.beginPath(); px.arc(p[0] / q + roi.x, p[1] / q + roi.y, 7 / pk, 0, 7); px.stroke(); } } px.restore(); }
      if (now - lastUi > 150) { lastUi = now; const d = done + fr.t - a, r = (now - A.t1) / 1000 / Math.max(0.3, d); $('#pb').style.width = Math.min(100, d / T * 100) + '%'; $('#pt').textContent = Math.min(99, Math.floor(d / T * 100)) + '%'; $('#ps').textContent = d > 2 ? `약 ${mmss(Math.max(1, (T - d) * r))} 남았습니다.` : '공과 선수를 찾고 있습니다.'; await pause(); }
    }
    done += b - a;
  }
  wl?.release?.().catch(() => {}); wl = null; A.busy = false;
  if (A.stop) { show('table'); toast('분석을 중지했습니다.'); return; }
  $('#pt').textContent = '정리 중'; $('#ps').textContent = ''; await pause();
  const took = (performance.now() - t0) / 1000, rate = (performance.now() - A.t1) / 1000 / T; LS.set('rate', rate);
  const base = { kind: 'tt_mobile', v: 1, id: Date.now(), at: new Date().toISOString(), video: A.file.name, mode: A.mode, segs: A.segs, W: A.W, H: A.H, took, rate, pose: poseKind(), read: src.kind, dim: `${src.w}×${src.h}`, vfps: src.fps, ms: { ball: tB / frames, pose: tP / Math.max(1, poses.length), frames } };
  if (person) A.R = { ...base, names: {}, person: E.summarizePerson({ series: poses, hz, dur: T }) };
  else { const fz = F.res.map(([f, c]) => [f, c.map((p) => [p[0] / q + roi.x, p[1] / q + roi.y])]); A.R = { ...base, names: { L: $('#nL').value.trim() || A.ord.names.L, R: $('#nR').value.trim() || A.ord.names.R }, sum: E.summarize({ frames: fz, cuts: [...cuts, ...F.sceneCuts()], poses, cal, fps, scale, dur: T }) }; }
  prep(); await keep(slim(A.R)); result();
}
function prep() { // 재생 화면에 겹쳐 그릴 자료
  const s = A.R.sum; if (!s) return;
  s.tr = s.tracks.filter((t) => { const a = t[0], b = t[t.length - 1]; return t.length >= 6 && Math.hypot(b[1] - a[1], b[2] - a[2]) > 60 * s.scale; }).map((t) => t.map(([f, x, y]) => [f / s.fps, x, y]));
}

/* ---------- 5. 결과 ---------- */
const OV = LS.get('ov', { ball: 1, pose: 1, land: 1, only: 0 }), SEC = LS.get('sec', { sum: 1, ral: 1, land: 1, move: 1, pos: 1 });
const rv = $('#rv'), ro = $('#ro'), rx = ro.getContext('2d');
const CL = { L: '#ffb02e', R: '#6fe0ff' };
function result() { $('#rprev').textContent = A.R.sum ? '이전 랠리' : '3초 전'; $('#rnext').textContent = A.R.sum ? '다음 랠리' : '3초 후';
  show('res'); const R = A.R, old = R.old; $('#rstage').hidden = $('#rplay').hidden = !!old; A.ri = -1;
  const ov = R.person ? [['pose', '자세']] : [['ball', '공 궤적'], ['land', '바운드'], ['pose', '자세'], ['only', '랠리만 재생']];
  const sec = R.person ? [] : [['sum', '요약'], ['ral', '랠리'], ['land', '바운드 위치'], ['move', '선수 이동'], ['pos', '자세']];
  $('#show').innerHTML = (old ? '' : ov.map(([k, n]) => `<button data-o="${k}" class="${OV[k] ? 'on' : ''}" aria-pressed="${!!OV[k]}">${n}</button>`).join('')); $('#show').hidden = old;
  $('#out').innerHTML = (sec.length ? `<h2>보고 싶은 항목</h2><div class="chips" id="secs">${sec.map(([k, n]) => `<button data-s="${k}" class="${SEC[k] ? 'on' : ''}" aria-pressed="${!!SEC[k]}">${n}</button>`).join('')}</div>` : '') + '<div id="body"></div>';
  body(); const m = R.ms || {};
  $('#acc').innerHTML = `분석한 길이 ${mmss(R.segs.reduce((s, [a, b]) => s + b - a, 0))}, 걸린 시간 ${mmss(R.took)}. 영상 ${esc(R.dim)}, 초당 ${Math.round(R.vfps)}프레임. 관절 계산 ${esc(R.pose)}, 읽기 ${R.read === 'codecs' ? '빠른 방식' : '느린 방식'}.<br>속도와 거리는 카메라 한 대로 어림한 값입니다. 회전과 자세한 해설은 PC 프로그램에서 볼 수 있습니다.`;
  if (!old) { rv.currentTime = Math.max(0, (R.sum?.rallies[0]?.start ?? R.segs[0][0]) - 1); requestAnimationFrame(overlay); }
}
$('#show').onclick = (e) => { const k = e.target.dataset.o; if (!k) return; OV[k] = OV[k] ? 0 : 1; LS.set('ov', OV); e.target.classList.toggle('on', !!OV[k]); e.target.setAttribute('aria-pressed', !!OV[k]); overlay(); };
$('#out').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s) { SEC[b.dataset.s] = SEC[b.dataset.s] ? 0 : 1; LS.set('sec', SEC); b.classList.toggle('on', !!SEC[b.dataset.s]); b.setAttribute('aria-pressed', !!SEC[b.dataset.s]); body(); } if (b.dataset.r) goRally(+b.dataset.r); if (b.dataset.t) { rv.currentTime = Math.max(0, +b.dataset.t - 0.8); rv.play(); scrollTo({ top: 0, behavior: 'smooth' }); } };
function goRally(i) { const r = A.R.sum?.rallies; if (!r?.length || A.R.old) return; A.ri = Math.max(0, Math.min(r.length - 1, i)); rv.currentTime = Math.max(0, r[A.ri].start - 1); rv.play().catch(() => {}); $$('.ral button').forEach((b) => b.classList.toggle('on', +b.dataset.r === A.ri)); scrollTo({ top: 0, behavior: 'smooth' }); }
const curR = () => { const r = A.R.sum?.rallies || [], t = rv.currentTime; let k = -1; r.forEach((x, i) => { if (x.start - 1.2 <= t) k = i; }); return k; };
$('#rprev').onclick = () => A.R.sum ? goRally(curR() - 1) : (rv.currentTime -= 3); $('#rnext').onclick = () => A.R.sum ? goRally(curR() + 1) : (rv.currentTime += 3);
$('#rpp').onclick = () => rv.paused ? rv.play() : rv.pause();
rv.onplay = () => { $('#rpp').textContent = '멈춤'; tick(); }; rv.onpause = () => { $('#rpp').textContent = '재생'; overlay(); }; rv.onseeked = () => overlay();
function tick() {
  if (rv.paused || step !== 'res') return; const s = A.R.sum;
  if (OV.only && s?.rallies.length) { const t = rv.currentTime, r = s.rallies; if (!r.some((x) => t >= x.start - 1.3 && t <= x.end + 1)) { const n = r.find((x) => x.start - 1 > t); if (n) rv.currentTime = n.start - 1; else rv.pause(); } }
  if (rv.requestVideoFrameCallback) rv.requestVideoFrameCallback((_, m) => { overlay(m.mediaTime); tick(); }); else requestAnimationFrame(() => { overlay(); tick(); });
}
function overlay(t = rv.currentTime) {
  const R = A.R; if (step !== 'res' || !R || R.old) return; const b = rv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(b.width * dpr), h = Math.round(b.height * dpr); if (ro.width !== w || ro.height !== h) { ro.width = w; ro.height = h; } rx.setTransform(1, 0, 0, 1, 0, 0); rx.clearRect(0, 0, w, h);
  const k = Math.min(w / R.W, h / R.H); rx.setTransform(k, 0, 0, k, (w - R.W * k) / 2, (h - R.H * k) / 2); const u = dpr / k, s = R.sum;
  if (OV.pose) { const near = (a) => { let m = null; for (const p of a) { const d = Math.abs(p.t - t); if (d < 0.17 && (!m || d < m.d)) m = { d, p }; } return m?.p; }; if (s) for (const g of 'LR') { const p = near(s.series[g]); if (p) bones(rx, p.k, CL[g], 2.5 * u); } else { const p = near(R.person.series); if (p) bones(rx, p.k, CL.L, 3 * u); } }
  if (!s) return;
  if (OV.land) for (const c of s.bounces) { const d = t - c.t; if (d >= 0 && d < 1.2) { rx.globalAlpha = 1 - d / 1.2; rx.beginPath(); rx.ellipse(c.u, c.v, 11 * u, 5.5 * u, 0, 0, 7); rx.lineWidth = 2.5 * u; rx.strokeStyle = CL[c.h]; rx.stroke(); } } rx.globalAlpha = 1;
  if (OV.ball) for (const g of s.tr) { if (g[0][0] > t || g[g.length - 1][0] < t - 0.4) continue; const p = g.filter((q) => q[0] <= t + 0.005 && q[0] > t - 0.4); for (let i = 1; i < p.length; i++) { rx.globalAlpha = 0.25 + 0.75 * i / p.length; rx.beginPath(); rx.moveTo(p[i - 1][1], p[i - 1][2]); rx.lineTo(p[i][1], p[i][2]); rx.lineWidth = 3 * u; rx.lineCap = 'round'; rx.strokeStyle = '#fff'; rx.stroke(); } rx.globalAlpha = 1; }
}
const tableSvg = (inner, x0 = -0.15, x1 = 2.89, y0 = -0.2, y1 = 1.72) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" role="img"><rect x="0" y="0" width="2.74" height="1.525" fill="#1c57b8" stroke="#fff" stroke-width=".022"/><path d="M0 .7625H2.74" stroke="#fff" stroke-width=".008" opacity=".7"/><path d="M1.37 -.1V1.625" stroke="#fff" stroke-width=".022"/>${inner}</svg>`;
const landSvg = (s) => tableSvg(s.strokes.map((q) => `<circle cx="${q.x.toFixed(3)}" cy="${(1.525 - q.y).toFixed(3)}" r=".034" fill="${CL[q.h]}" fill-opacity=".85" stroke="#071d49" stroke-width=".008"/>`).join(''));
const moveSvg = (s) => tableSvg(['L', 'R'].map((h) => s.series[h].map((p) => `<circle cx="${p.x.toFixed(2)}" cy="${(1.525 - p.y).toFixed(2)}" r=".05" fill="${CL[h]}" fill-opacity=".16"/>`).join('')).join(''), -2.6, 5.34, -1.1, 2.62);
const nm = (h) => `<span class="cl ${h}">${esc(A.R.names[h])}</span>`;
function tbl(rows) { return `<table><thead><tr><th></th><th>${nm('L')}</th><th>${nm('R')}</th></tr></thead><tbody>${rows.map(([n, a, b]) => `<tr><td>${n}</td><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>`; }
function says(R) {
  const s = R.sum, o = [], P = s.players, N = R.names, les = R.mode === 'lesson'; if (!s.rallies.length) return ['공이 탁구대에 튄 장면을 찾지 못했습니다. 탁구대 모서리와 영상 밝기를 확인해 주세요.'];
  const m = s.rallies.reduce((a, b) => b.hits > a.hits ? b : a); o.push(`가장 긴 ${les ? '연속 타구' : '랠리'}는 ${m.n}번째로, 약 ${m.hits}번 주고받았습니다(${mmss(m.start)}).`);
  if (P.L.ok && P.R.ok && P.L.lateral + P.R.lateral > 4) { const a = P.L.lateral, b = P.R.lateral, h = a > b ? 'L' : 'R', d = Math.max(a, b) / Math.max(0.1, Math.min(a, b)); o.push(d > 1.25 ? `${N[h]} 쪽이 좌우로 ${d.toFixed(1)}배 더 많이 움직였습니다.` : '두 선수의 좌우 이동 거리는 비슷합니다.'); }
  for (const h of 'LR') { const q = s.strokes.filter((x) => x.h === h && !x.serve); if (q.length < 8) continue; const y = q.map((x) => h === 'L' ? x.y : 1.525 - x.y), l = y.filter((v) => v > 1.0166).length / q.length, r = y.filter((v) => v < 0.5084).length / q.length, c = 1 - l - r, z = [[l, '왼쪽'], [c, '가운데'], [r, '오른쪽']].sort((a, b) => b[0] - a[0])[0]; if (z[0] > 0.5) o.push(`${N[h]}의 공은 치는 사람 기준 ${z[1]} 코스로 ${Math.round(z[0] * 100)}% 들어갔습니다.`); }
  return o;
}
function body() {
  const R = A.R, s = R.sum, les = R.mode === 'lesson'; let h = '';
  if (R.person) { $('#body').innerHTML = personHtml(R.person); return; }
  const P = s.players, rn = les ? '연속 타구' : '랠리';
  if (SEC.sum) h += `<h2>요약</h2><div class="kp"><div><b>${s.rallies.length}</b><span>${rn} 수</span></div><div><b>${n1(s.hitsMean)}</b><span>평균 타수</span></div><div><b>${s.hitsMax}</b><span>가장 긴 타수</span></div></div><ul class="say">${says(R).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` + tbl([['친 공', P.L.strokes, P.R.strokes], ['그중 서브', P.L.serves, P.R.serves], ['공 속도 중간값', ...['L', 'R'].map((k) => P[k].speed ? Math.round(P[k].speed.med) + 'km/h' : '–')], ['가장 빠른 공', ...['L', 'R'].map((k) => P[k].speed ? Math.round(P[k].speed.max) + 'km/h' : '–')]]);
  if (SEC.ral && s.rallies.length) h += `<h2>${rn} 목록</h2><div class="ral">${s.rallies.map((r, i) => `<button data-r="${i}"><b>${r.n}번</b><small>${mmss(r.start)}</small><i style="width:${Math.max(6, r.hits / s.hitsMax * 100)}%"></i><b>${r.hits}타</b></button>`).join('')}</div>`;
  if (SEC.land) h += `<h2>바운드 위치</h2><div class="maps">${landSvg(s)}</div><p class="hint">점 색은 친 선수입니다. 아래쪽이 카메라와 가까운 쪽입니다.</p>`;
  if (SEC.move) h += `<h2>선수 이동</h2><div class="maps">${moveSvg(s)}</div>` + tbl([['좌우 이동 거리', ...['L', 'R'].map((k) => P[k].ok ? n1(P[k].lateral, 0) + 'm' : '–')], ['앞뒤까지 합친 거리', ...['L', 'R'].map((k) => P[k].total != null ? n1(P[k].total, 0) + 'm' : '–')], ['움직인 좌우 폭', ...['L', 'R'].map((k) => P[k].ok ? n1(P[k].width) + 'm' : '–')], ['탁구대와의 거리', ...['L', 'R'].map((k) => P[k].back != null ? n1(P[k].back) + 'm' : '–')]]) + `<p class="hint">${['L', 'R'].filter((k) => !P[k].ok || P[k].cover < 0.5 || P[k].feet < 0.4).map((k) => !P[k].ok ? `${esc(R.names[k])}: 화면에서 충분히 찾지 못했습니다.` : P[k].cover < 0.5 ? `${esc(R.names[k])}: 전체의 ${Math.round(P[k].cover * 100)}%에서만 보여 실제보다 적게 나올 수 있습니다.` : `${esc(R.names[k])}: 다리가 자주 가려져 앞뒤 위치는 어림한 값입니다.`).join(' ')}</p>`;
  if (SEC.pos) h += `<h2>자세</h2>` + tbl([['무릎 각도(펴면 180°)', ...['L', 'R'].map((k) => P[k].knee ? Math.round(P[k].knee) + '°' : '–')], ['상체 숙임', ...['L', 'R'].map((k) => P[k].lean ? Math.round(P[k].lean) + '°' : '–')], ['발 너비(상체 길이 대비)', ...['L', 'R'].map((k) => P[k].stance ? n1(P[k].stance) + '배' : '–')]]) + '<p class="hint">화면에 보이는 각도의 중간값입니다. 카메라 방향에 따라 달라지므로 같은 위치에서 찍은 영상끼리 견주세요.</p>';
  $('#body').innerHTML = h || '<p class="hint">위에서 보고 싶은 항목을 켜세요.</p>';
}
function personHtml(p) {
  if (!p.ok) return '<p>사람을 충분히 찾지 못했습니다. 상자를 다시 맞추고, 몸 전체가 보이는 구간을 골라 주세요.</p>';
  const per = p.swings.length / p.dur * 60;
  return `<h2>요약</h2><div class="kp"><div><b>${p.swings.length}</b><span>스윙 수(추정)</span></div><div><b>${Math.round(per)}</b><span>1분당 스윙</span></div><div><b>${n1(p.lateral, 0)}m</b><span>좌우 이동</span></div></div><table><tbody><tr><td>라켓 든 손(추정)</td><td>${p.hand || '더 긴 구간 필요'}</td></tr><tr><td>무릎 각도(펴면 180°)</td><td>${p.knee ? Math.round(p.knee) + '°' : '–'}</td></tr><tr><td>가장 낮을 때 무릎</td><td>${p.kneeMin ? Math.round(p.kneeMin) + '°' : '–'}</td></tr><tr><td>상체 숙임</td><td>${p.lean ? Math.round(p.lean) + '°' : '–'}</td></tr><tr><td>발 너비(상체 길이 대비)</td><td>${p.stance ? n1(p.stance) + '배' : '–'}</td></tr><tr><td>스윙 때 손 속도</td><td>${p.swingV ? n1(p.swingV) + 'm/s' : '–'}</td></tr></tbody></table><p class="hint">키 170cm로 어림한 거리와 속도입니다. 각도는 화면에 보이는 값이라 카메라 방향에 따라 달라집니다.</p>${p.swings.length && !A.R.old ? `<h2>스윙 목록</h2><div class="ral">${p.swings.map((x, i) => `<button data-t="${x.t}"><b>${i + 1}번</b><small>${mmss(x.t)}</small><i style="width:${x.v / Math.max(...p.swings.map((y) => y.v)) * 100}%"></i><b>${n1(x.v)}</b></button>`).join('')}</div>` : ''}`;
}

/* ---------- 기록 보관·저장 ---------- */
function slim(R) { // 관절·궤적 원본을 뺀 작은 기록(드라이브·보관용)
  const r2 = (v) => Math.round(v * 100) / 100, o = { ...R }; delete o.old;
  if (R.sum) { const s = R.sum; o.sum = { fps: s.fps, dur: s.dur, scale: s.scale, hitsMean: s.hitsMean, hitsMax: s.hitsMax, rallies: s.rallies, strokes: s.strokes, players: s.players, bounces: s.bounces.map((b) => ({ t: r2(b.t), x: r2(b.x), y: r2(b.y), h: b.h })), series: { L: s.series.L.map((p) => ({ t: r2(p.t), x: r2(p.x), y: r2(p.y), feet: p.feet })), R: s.series.R.map((p) => ({ t: r2(p.t), x: r2(p.x), y: r2(p.y), feet: p.feet })) } }; }
  if (R.person) { o.person = { ...R.person }; delete o.person.series; } return o;
}
const db = () => new Promise((ok, no) => { const q = indexedDB.open('ttm', 1); q.onupgradeneeded = () => q.result.createObjectStore('r', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const store = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('r', mode), q = f(t.objectStore('r')); t.oncomplete = () => { d.close(); ok(q?.result); }; t.onerror = () => no(t.error); }); };
async function keep(r) { try { await store('readwrite', (s) => s.put(r)); const all = await store('readonly', (s) => s.getAllKeys()); if (all.length > 30) await store('readwrite', (s) => { all.slice(0, all.length - 30).forEach((k) => s.delete(k)); }); } catch (e) { console.warn(e); } }
const title = (r) => r.person || r.mode === 'person' ? '선수 자세' : `${r.names.L} 대 ${r.names.R}`;
const when = (r) => { const d = new Date(r.at); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
async function recents() {
  let a = []; try { a = (await store('readonly', (s) => s.getAll())).sort((x, y) => y.id - x.id); } catch {}
  $('#recent').innerHTML = a.length ? '<h2>지난 분석</h2>' + a.map((r) => `<div class="sg"><span>${esc(title(r))}<br><small class="hint">${when(r)}, ${r.sum ? r.sum.rallies.length + (r.mode === 'lesson' ? '회 연속 타구' : '랠리') : (r.person?.swings?.length || 0) + '스윙'}</small></span><button data-v="${r.id}">보기</button><button data-x="${r.id}">지우기</button></div>`).join('') : '';
  $('#recent').onclick = async (e) => { const d = e.target.dataset; if (d.v) { A.R = { ...a.find((r) => r.id === +d.v), old: true }; result(); } if (d.x) { await store('readwrite', (s) => s.delete(+d.x)); recents(); } };
}
const fileName = (R, ext) => { const d = new Date(R.at), p = (v) => String(v).padStart(2, '0'); return `탁구_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}_${title(R).replace(/[\\/:*?"<>|]/g, '_')}.${ext}`; };
async function give(blob, name) { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); }
$('#saveImg').onclick = async () => { const b = await card(A.R); sheet('<h2>결과 그림</h2><img alt="분석 결과" style="width:100%;border-radius:10px"><button class="big" id="g">저장·공유</button>', (c) => { c.querySelector('img').src = URL.createObjectURL(b); c.querySelector('#g').onclick = () => give(b, fileName(A.R, 'png')); }); };
async function card(R) {
  const c = document.createElement('canvas'); c.width = 1080; const s = R.sum, p = R.person, H = s ? 1500 : 900; c.height = H; const x = c.getContext('2d'), f = (z, w = 400) => `${w} ${z}px -apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif`; x.fillStyle = '#071d49'; x.fillRect(0, 0, 1080, H); x.fillStyle = '#fff'; x.font = f(56, 700); x.fillText(title(R), 60, 110, 960); x.fillStyle = '#b9cdf5'; x.font = f(32); x.fillText(when(R) + ' 탁구 간단 분석', 60, 162);
  const kp = s ? [[s.rallies.length, R.mode === 'lesson' ? '연속 타구 수' : '랠리 수'], [n1(s.hitsMean), '평균 타수'], [s.hitsMax, '가장 긴 타수']] : [[p.swings?.length ?? 0, '스윙 수(추정)'], [Math.round((p.swings?.length || 0) / p.dur * 60), '1분당 스윙'], [n1(p.lateral, 0) + 'm', '좌우 이동']];
  kp.forEach(([v, n], i) => { x.fillStyle = '#ffb02e'; x.font = f(96, 700); x.fillText(String(v), 60 + i * 330, 300); x.fillStyle = '#b9cdf5'; x.font = f(30); x.fillText(n, 60 + i * 330, 348); });
  let y = 410; const row = (n, a, b, hd) => { x.font = f(hd ? 32 : 36, hd ? 700 : 400); x.textAlign = 'left'; x.fillStyle = '#b9cdf5'; x.fillText(n, 60, y); x.textAlign = 'right'; x.fillStyle = hd ? CL.L : '#fff'; x.fillText(a, b == null ? 1020 : 740, y, 260); if (b != null) { x.fillStyle = hd ? CL.R : '#fff'; x.fillText(b, 1020, y, 260); } x.textAlign = 'left'; y += 58; };
  if (s) { const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(landSvg(s).replace('<svg ', '<svg width="960" height="606" ')); await im.decode(); x.drawImage(im, 60, y - 20, 960, 606); y += 660; const P = s.players, g = (k, u, d = 0) => ['L', 'R'].map((h) => P[h][k] != null && Number.isFinite(P[h][k]) ? P[h][k].toFixed(d) + u : '–'); row('', R.names.L, R.names.R, true); row('친 공', ...g('strokes', '')); row('공 속도 중간값(추정)', ...['L', 'R'].map((h) => P[h].speed ? Math.round(P[h].speed.med) + 'km/h' : '–')); row('좌우 이동', ...g('lateral', 'm')); row('무릎 각도', ...g('knee', '°')); }
  else if (p.ok) { y = 450; row('라켓 든 손(추정)', p.hand || '–'); row('무릎 각도', p.knee ? Math.round(p.knee) + '°' : '–'); row('상체 숙임', p.lean ? Math.round(p.lean) + '°' : '–'); row('발 너비(상체 대비)', p.stance ? n1(p.stance) + '배' : '–'); }
  return new Promise((r) => c.toBlob(r, 'image/png'));
}

/* ---------- 구글 드라이브 바로 저장(골프 캐디와 같은 방식: 내 계정의 Apps Script) ---------- */
function driveCode(s) { try { let t = String(s || '').trim(); const m = /drive=([A-Za-z0-9_-]+)/.exec(t); if (m) t = m[1]; const j = JSON.parse(atob(t.replace(/-/g, '+').replace(/_/g, '/'))); return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(j.u) && j.k ? { u: j.u, k: j.k } : null; } catch { return null; } }
if (/drive=/.test(location.hash)) { const d = driveCode(location.hash); history.replaceState(null, '', location.pathname + location.search); if (d) { LS.set('drive', d); setTimeout(() => toast('구글 드라이브 바로 저장을 연결했습니다.'), 600); } }
async function post(d, b) { const r = await fetch(d.u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: d.k, ...b }), redirect: 'follow', credentials: 'omit', cache: 'no-store' }); if (!r.ok) throw new Error('드라이브 응답 ' + r.status); let j; try { j = await r.json(); } catch { throw new Error('연결 주소를 확인해 주세요. 배포할 때 액세스 권한이 "모든 사용자"여야 합니다.'); } if (!j.ok) throw new Error(j.error === 'key' ? '연결 암호가 다릅니다. PC에서 연결 코드를 다시 받아 주세요.' : j.error || '저장 실패'); return j; }
$('#saveDrv').onclick = async () => {
  const R = slim(A.R), name = fileName(A.R, 'json'), text = JSON.stringify(R), d = LS.get('drive', null), file = () => give(new Blob([text], { type: 'application/json' }), name);
  if (!d) { sheet('<h2>분석 기록 저장</h2><p>구글 드라이브 바로 저장이 아직 연결되지 않았습니다. 파일로 저장하거나, PC의 휴대폰 탁구 앱 화면에서 받은 코드로 연결하세요.</p><button id="f">파일로 저장·공유</button><button id="c">드라이브 연결</button>', (c) => { c.querySelector('#f').onclick = file; c.querySelector('#c').onclick = driveSheet; }); return; }
  toast('구글 드라이브에 올리는 중입니다…'); try { const j = await post(d, { name, text }); toast(`구글 드라이브 ‘${j.folder}’ 폴더에 저장했습니다.`); } catch (e) { sheet(`<h2>드라이브에 저장하지 못했습니다</h2><p>${esc(e.message)}</p><button id="f">파일로 저장·공유</button>`, (c) => { c.querySelector('#f').onclick = file; }); }
};
function driveSheet() {
  const d = LS.get('drive', null); sheet(`<h2>구글 드라이브 바로 저장</h2><p class="hint">PC 프로그램의 ‘휴대폰 탁구 앱’ 화면에서 만든 연결 코드를 한 번 넣으면, 분석 기록이 정해 둔 드라이브 폴더에 바로 저장됩니다. 코드는 이 휴대폰에만 보관합니다.</p><textarea id="dc" rows="3" placeholder="연결 코드 붙여넣기"></textarea><button id="ds">연결하고 시험</button>${d ? '<button id="dt">지금 연결 시험</button><button id="dx">연결 끊기</button>' : ''}<p id="dm" class="hint">${d ? '연결돼 있습니다.' : ''}</p>`, (c) => {
    const m = c.querySelector('#dm'), test = async (k) => { m.textContent = '시험하는 중입니다…'; try { const j = await post(k, { ping: true }); m.textContent = `연결됐습니다. 저장 폴더: ${j.folder}`; return true; } catch (e) { m.textContent = e.message; } };
    c.querySelector('#ds').onclick = async () => { const k = driveCode(c.querySelector('#dc').value); if (!k) { m.textContent = '코드를 읽지 못했습니다. PC 화면의 코드를 전부 복사해 붙여 넣어 주세요.'; return; } if (await test(k)) LS.set('drive', k); };
    if (d) { c.querySelector('#dt').onclick = () => test(d); c.querySelector('#dx').onclick = () => { LS.set('drive', null); driveSheet(); }; }
  });
}
$('#menu').onclick = () => { if (A.busy) return; const cpu = LS.get('cpu', false), alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches; sheet(`<h2>메뉴</h2>${alone ? '' : '<p class="hint">홈 화면에 추가하려면 사파리의 공유 단추를 누르고 ‘홈 화면에 추가’를 고르세요.</p>'}<button id="a">구글 드라이브 바로 저장</button><button id="b">자세 계산: ${cpu ? 'CPU만 사용' : '자동 선택'}</button><button id="i">이 휴대폰 점검</button><button id="z">닫기</button>`, (c) => {
  c.querySelector('#a').onclick = driveSheet; c.querySelector('#z').onclick = closeSheet; c.querySelector('#b').onclick = () => { LS.set('cpu', !cpu); toast(!cpu ? 'CPU만 씁니다. 앱을 다시 열면 적용됩니다.' : '자동으로 고릅니다. 앱을 다시 열면 적용됩니다.'); closeSheet(); };
  c.querySelector('#i').onclick = async () => { const ok = async (codec, w, h) => { try { return (await VideoDecoder.isConfigSupported({ codec, codedWidth: w, codedHeight: h })).supported ? '가능' : '안 됨'; } catch { return '안 됨'; } }; sheet(`<h2>이 휴대폰 점검</h2><table><tbody><tr><td>빠른 영상 해석</td><td>${'VideoDecoder' in window ? '가능' : '안 됨'}</td></tr><tr><td>H.264 1080p</td><td>${await ok('avc1.640033', 1920, 1080)}</td></tr><tr><td>HEVC 4K(고효율)</td><td>${await ok('hvc1.1.6.L153.B0', 3840, 2160)}</td></tr><tr><td>화면 켜 두기</td><td>${navigator.wakeLock ? '가능' : '안 됨'}</td></tr><tr><td>지난 분석 속도</td><td>${LS.get('rate') ? `1초 영상에 ${LS.get('rate').toFixed(2)}초` : '기록 없음'}</td></tr></tbody></table><button id="z">닫기</button>`, (k) => { k.querySelector('#z').onclick = closeSheet; }); };
}); };

document.documentElement.dataset.v = 'ready';
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
show('home');
window.__tt = A; // 시험용
