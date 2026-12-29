import * as E from './engine.js';
import { openSource } from './source.js';
import { initPose, detectPeople, poseAt, poseKind } from './pose.js';
import { initBall, BallPipe, Cam, Hide, camAt, toRef, toView } from './track.js';
import { thumb, plan, stagePaint, lengthOf } from './film.js';
import { Film, pcPage } from './filmjob.js';
import { docSections } from './doc.js';
import { Talk, seriesOf } from './talk.js';
import { ytSheet, ytHome } from './yt.js';
import * as RP from './report.js';
import * as CMP from './cmp.js';
import { Coach, keywords, replayBadge } from './coach.js';
import { think, warm, rest, board } from './think.js';
import { Follower, groupPeople, boxAt, polish, reliability, coreV, sigD } from './people.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem('ttm_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('ttm_' + k) : localStorage.setItem('ttm_' + k, JSON.stringify(v)); } catch {} } };
const mmss = (t, d = 0) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(d).padStart(d ? 3 + d : 2, '0'); };
const n1 = (v, d = 1) => v == null || !Number.isFinite(v) ? '–' : v.toFixed(d);
const pause = () => new Promise((r) => setTimeout(r, 0));
const ic = (n) => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
function sheet(html, bind) { $('#sheetc').innerHTML = html; $('#sheet').hidden = false; $('#sheetc').scrollTop = 0; SH?.open(); bind?.($('#sheetc')); }
const UI = window.UI, SH = UI?.sheet({ box: $('#sheet'), card: $('#sheetc'), hide: () => { $('#sheet').hidden = true; }, isOpen: () => !$('#sheet').hidden });
$('#sheet').onclick = (e) => { if (e.target.id === 'sheet') closeSheet(); };
const closeSheet = () => { if (SH) SH.close(); else $('#sheet').hidden = true; };

const A = { who: {}, info: null, file: null, url: '', src: null, W: 0, H: 0, S: 1, segs: [], cur: 0, mode: 'match', pts: null, net: {}, turn: false, half: false, hp: null, ord: null, chk: null, R: null, stop: false, busy: false };
/* ---------- 가로 화면 ---------- */
// 휴대폰을 눕히면 저절로, 회전 잠금이 켜져 있으면 위쪽 가로 단추로 앱을 돌려 넓게 본다.
let turned = false; const root = document.documentElement;
function layout() {
  const w = innerWidth, h = innerHeight, land = w > h; if (land) turned = false; root.classList.toggle('turned', turned); root.classList.toggle('wide-on', turned || (land && h < 620));
  root.style.setProperty('--vh', (turned ? w : h) + 'px'); root.style.setProperty('--vw', (turned ? h : w) + 'px'); $('#rot').style.display = land ? 'none' : ''; $('#rot').setAttribute('aria-pressed', turned);
  requestAnimationFrame(() => { if (step === 'table') drawTable(); if (step === 'check') kDraw(); if (step === 'res') overlay(); });
}
if (window.ResizeObserver) { const o = new ResizeObserver(() => { root.style.setProperty('--hh', $('header').offsetHeight + 'px'); root.style.setProperty('--sh', $('#rstage').offsetHeight + 'px'); }); o.observe($('header')); o.observe($('#rstage')); } // 붙어 있는 것들의 높이
$('#rot').onclick = () => { turned = !turned; layout(); };
/** 누른 자리를 요소 안 좌표(0~1)로. 앱을 돌려 놓았을 때도 맞다 */
const local = (el, e) => { const r = el.getBoundingClientRect(); return turned ? [(e.clientY - r.top) / r.height, (r.right - e.clientX) / r.width] : [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
const toTop = (smooth) => { const o = { top: 0, behavior: smooth ? 'smooth' : 'auto' }; turned ? $('#scr').scrollTo(o) : scrollTo(o); };
const TT = { home: '탁구 분석', live: '연습 코치', cmp: '스윙 비교', pick: '경기 영상', range: '분석 구간', table: '탁구대 지정', check: '사람·관절 확인', run: '분석 중', res: '분석 결과', make: '썸네일·영상 만들기', img: '결과 이미지' };
let step = 'home', talk = null;
const KN = { match: '경기 영상', lesson: '레슨' }, CNT = { match: 0, lesson: 0 };
const FLOW = [['pick', '영상'], ['range', '구간'], ['table', '탁구대'], ['check', '사람 확인'], ['run', '분석'], ['res', '결과']];
function steps(s) {
  const i = FLOW.findIndex(([k]) => k === s), el = $('#steps'), X = (k) => 34 + k * 66.4, y = 20, go = (k) => k < i && s !== 'run' && FLOW[k][0] !== 'run'; el.hidden = i < 0 || (s === 'res' && !!A.R?.old); if (el.hidden) { el.innerHTML = ''; return; }
  el.innerHTML = `<svg viewBox="0 0 400 46" role="group" aria-label="여섯 단계 가운데 ${i + 1}번째, ${FLOW[i][1]}">` + FLOW.slice(1).map((_, k) => `<path class="${k < i ? 'done' : 'todo'}" d="M${X(k)} ${y}Q${(X(k) + X(k + 1)) / 2} ${y - 26} ${X(k + 1)} ${y}"/>`).join('')
    + FLOW.map(([, n], k) => `${k === i ? `<circle class="glow" cx="${X(k)}" cy="${y}" r="11"/>` : ''}<circle class="${k < i ? 'done' : k === i ? 'now' : 'todo'}" cx="${X(k)}" cy="${y}" r="${k === i ? 6.5 : 3}"/><text class="${k === i ? 'now' : k < i ? 'done' : ''}" x="${X(k)}" y="42" text-anchor="middle">${n}</text>${go(k) ? `<rect class="go" data-go="${FLOW[k][0]}" x="${X(k) - 33}" y="-2" width="66" height="50" rx="8" tabindex="0" role="button" aria-label="${n} 단계로 돌아가기"/>` : ''}`).join('') + '</svg>';
}
/** 머리줄 제목. 고른 갈래(경기 영상·레슨)를 분석 흐름 내내 작은 표로 보여 준다 */
function head(s) { const t = $('#ttl'); t.textContent = s === 'pick' ? KN[A.kind] : TT[s]; if (s !== 'pick' && FLOW.some(([k]) => k === s) && !(s === 'res' && A.R?.old)) t.insertAdjacentHTML('beforeend', ` <small class="kd ${A.kind}">${A.kind === 'match' ? '경기' : '레슨'}</small>`); }
/** 홈에서 고른 갈래. 레슨 안에서는 탁구대가 보이는지(레슨·선수만)만 탁구대 단계에서 고른다 */
function setKind(k) { A.kind = k === 'lesson' ? 'lesson' : 'match'; LS.set('kind', A.kind); root.dataset.kind = A.kind; $('#mode').dataset.k = A.kind; if ((A.kind === 'match') !== (A.mode === 'match')) A.mode = A.kind; }
const TIPS = { match: ['탁구대 네 모서리와 두 선수가 다 보이게 옆이나 비스듬한 위치에서 찍습니다.'], lesson: ['레슨생 온몸과 탁구대 절반 이상이 보이게 옆이나 비스듬한 위치에서 찍습니다.', '탁구대가 안 보이는 영상도 자세와 스윙은 분석합니다.'] };
const TIP2 = ['삼각대를 권합니다. 손에 들고 찍어도 흔들림은 바로잡지만, 크게 돌리거나 확대하면 맞지 않습니다.', '1080p 60프레임을 권합니다. 어두우면 공이 흐려져 놓치는 공이 늘어납니다.'];
function pickOpen() { const m = A.kind === 'match'; $('#pkAsk').textContent = m ? '분석할 경기 영상을 고르세요' : '분석할 레슨 영상을 고르세요'; $('#pkS').textContent = m ? '휴대폰에 있는 경기 영상' : '휴대폰에 있는 레슨 영상'; $('#tipL').innerHTML = [...TIPS[A.kind], ...TIP2].map((t) => `<li>${t}</li>`).join(''); $('#tips').open = !CNT[A.kind]; const art = $(`.door[data-k=${A.kind}] .art`); $('#pkHero').className = `hero ${m ? 'play' : 'learn'}`; $('#pkArt').innerHTML = art.outerHTML.replace(/\b([hl]g[A-Z])\b/g, '$1p'); }
const ORD = ['home', 'live', 'pick', 'range', 'table', 'check', 'run', 'res', 'make', 'img', 'cmp'];
let LV = null; const liveOpen = async () => { show('live'); try { LV ||= await import('./live.js'); if (step === 'live') LV.open({ box: $('#s-live'), LS, toast, home: () => show('home'), top: toTop, count: (e) => UI?.count?.(e) }); } catch (e) { console.error(e); toast('연습 코치를 열지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'); if (step === 'live') show('home'); } }; // 연습 중 음성 코치
/* 스윙 비교: 분석해 둔 내 스윙 두 개를 겹쳐 본다. from = 돌아갈 화면 */
let CX = null, cxFrom = 'home'; async function cmpOpen(pick) {
  cxFrom = step === 'res' ? 'res' : 'home'; show('cmp'); try { if (!CX) { const M = await import('./swingcmp_m.js'); CX = M.mount($('#s-cmp'), CMP.source(() => A.R && !A.R.old && A.src ? { id: A.R.id, src: A.src, S: A.S, cam: A.R.cam } : null), { toast, sheet, closeSheet, share: give }); } if (step === 'cmp') await CX.open(pick); } catch (e) { console.error(e); toast('스윙 비교를 열지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'); if (step === 'cmp') show('home'); } }
function show(s) { if (step === 'cmp' && s !== 'cmp') CX?.stop(); if (step === 'live' && s !== 'live') LV?.close(); root.dataset.dir = ORD.indexOf(s) < ORD.indexOf(step) ? 'back' : 'fwd'; step = s; root.dataset.step = s; steps(s); for (const k in TT) $('#s-' + k).hidden = k !== s; head(s); if (s === 'pick') pickOpen(); $('#back').hidden = s === 'home' || s === 'run'; if (s !== 'make') $('#s-make').innerHTML = ''; if (s !== 'img') imgClear(); if (s !== 'res') talk?.close(); vid.pause(); $('#rv').pause(); toTop(); if (s === 'home') { recents(); YT.ytHome(); } FILM.hold(['range', 'table', 'check', 'run', 'live', 'cmp'].includes(s)); FILM.draw(); if (s === 'table') tableOpen(); if (s === 'check') checkOpen(); else kStop(); if (s === 'range') requestAnimationFrame(drawSegs); }
$('#back').onclick = () => step === 'cmp' ? (cxFrom === 'res' && A.R ? result('sw') : show('home')) : step === 'live' ? LV?.back?.() || show('home') : step === 'img' ? result() : step === 'make' ? result() : step === 'pick' ? UI?.vt ? UI.vt(() => show('home'), () => $('#pkHero'), () => $(`.door[data-k=${A.kind}]`)) : show('home') : show(step === 'range' ? 'pick' : step === 'table' ? 'range' : step === 'check' ? 'table' : A.R?.old ? 'home' : 'check');
const vid = $('#vid');
$('.doors').onclick = (e) => { const d = e.target.closest('.door'); if (!d) return; const go = () => { setKind(d.dataset.k); show('pick'); }; UI ? UI.vt(go, () => d, () => $('#pkHero')) : go(); };
const stepGo = (e) => { const g = e.target.dataset?.go; if (!g || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); if (A.busy) return toast('지금 하는 일이 끝난 뒤에 눌러 주세요.'); show(g); };
$('#steps').onclick = stepGo; $('#steps').onkeydown = stepGo;

/* ---------- 1. 영상 고르기 ---------- */
$('#file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); };
async function openFile(f, yt) { // yt: 유튜브 링크로 받은 영상이면 { url, title, from, dur, cut }
  toast('영상을 여는 중입니다…'); if (yt?.k) setKind(yt.k);
  if (A.url) URL.revokeObjectURL(A.url);
  Object.assign(A, { file: f, yt: yt || null, url: URL.createObjectURL(f), pts: null, net: {}, turn: false, half: false, hp: null, chk: null, R: null, cur: 0 });
  vid.src = A.url; $('#rv').src = A.url; vid.load();
  try { A.src = await openSource(f, vid); } catch (err) { toast('이 영상은 열 수 없습니다. ' + (err.message || '')); return; }
  const s = A.src, k = Math.min(1, 1920 / Math.max(s.w, s.h)); A.W = Math.round(s.w * k); A.H = Math.round(s.h * k); A.S = s.w / A.W;
  A.segs = [[0, Math.min(s.dur, 60)]];
  $('#vmeta').textContent = `${s.w}×${s.h}, 초당 ${Math.round(s.fps)}프레임, 길이 ${mmss(s.dur)}`;
  const w = []; if (yt) { const it = $('#iTitle'); it.value = (yt.title || '').slice(0, 40); it.dataset.yt = '1'; w.push(`유튜브에서 받은 영상입니다${yt.cut || yt.from > 0.5 ? `(원래 영상의 ${mmss(yt.from)}부터 ${mmss(yt.from + yt.dur)}까지)` : ''}.`); } else if ($('#iTitle').dataset.yt) { $('#iTitle').value = ''; delete $('#iTitle').dataset.yt; }
  if (Math.min(s.w, s.h) < 1000) w.push(yt ? '화질이 1080p보다 낮아 공을 놓칠 수 있습니다. 링크를 맡길 때 1080p를 고르면 더 정확합니다.' : '화질이 1080p보다 낮아 공을 놓칠 수 있습니다. 사진 선택 화면의 옵션에서 원본(현재) 형식을 고르거나, 파일 앱에 저장한 원본을 골라 보세요.'); if (s.fps < 45) w.push('초당 30프레임 영상은 빠른 공이 길게 번져 속도가 덜 정확합니다.'); if (s.kind === 'video') w.push('이 영상은 느린 방식으로 읽습니다. 시간이 더 걸립니다.');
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
  const T = total(), r = LS.get('rate2', null); // rate: 이 휴대폰에서 영상 1초를 분석하는 데 걸린 시간(초)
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
  let drag = null; const tl = $('#tl'), at = (e) => { return clampT(local(tl, e)[0] * A.src.dur); };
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
  if (!A.pts) resetPts(); $('#nL').value ||= LS.get('nL', ''); $('#nR').value ||= LS.get('nR', ''); $('#iDate').value ||= day(new Date(A.file.lastModified || Date.now())); if (!$('#pName').value) { const q = LS.get('people', []).find((x) => x.name === LS.get('lastp')); if (q) fill(PF, q); } setMode(A.mode);
}
function resetPts() { let g = findTable(); if (g) { const o = E.orderCorners(g, A.W, A.H, false), xs = g.map((p) => p[0]), ys = g.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys); if (!o?.cal || o.cal.err > 25 * A.W / 1920 || o.cal.cam[2] < 0.1 || w < 0.12 * A.W || h > 0.45 * A.H || ys.reduce((a, b) => a + b) / 4 < 0.33 * A.H) g = null; } A.auto = !!g; A.pts = g || [[0.3, 0.62], [0.4, 0.47], [0.62, 0.47], [0.72, 0.62]].map(([x, y]) => [x * A.W, y * A.H]); A.net = {}; A.turn = false; }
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
const stuName = () => $('#pName').value.trim() || '레슨생';
/* 레슨 인물 설정과 경기 정보 */
const PF = { name: 'pName', height: 'pHeight', hand: 'pHand', level: 'pLevel', grip: 'pGrip', years: 'pYears', tech: 'pTech', goal: 'pGoal', memo: 'pMemo' }, IFM = { title: 'iTitle', event: 'iEvent', round: 'iRound', date: 'iDate', note: 'iNote' };
const TECHS = [['기본 타법', [['fh_long', '포핸드 롱(기본 타법)'], ['bh_short', '백핸드 쇼트·푸시']]], ['공격', [['fh_drive', '포핸드 드라이브(톱스핀)'], ['bh_drive', '백핸드 드라이브'], ['fh_smash', '포핸드 스매시'], ['bh_smash', '백핸드 스매시(펀치)'], ['counter', '카운터 드라이브(맞드라이브)']]], ['짧은 공 처리', [['fh_flick', '포핸드 플릭'], ['bh_flick', '백핸드 플릭(치키타)'], ['fh_push', '포핸드 커트(보스커트)'], ['bh_push', '백핸드 커트(보스커트)'], ['stop', '스톱(짧게 놓기)']]], ['수비', [['fh_block', '포핸드 블록'], ['bh_block', '백핸드 블록'], ['chop', '수비 커트(초핑)'], ['lob', '로브']]], ['서브·리시브', [['serve', '서브'], ['receive', '리시브']]], ['풋워크', [['fw_side', '좌우 사이드 스텝'], ['fw_pivot', '돌아서기(백 쪽에서 포핸드)'], ['fw_inout', '전후(짧은 공 들어갔다 나오기)']]]];
$('#pLevel').innerHTML = '<option value="">고르지 않음</option>' + ['선수부', ...Array.from({ length: 11 }, (_, i) => i + 1 + '부')].map((x) => `<option>${x}</option>`).join('');
$('#pTech').innerHTML = '<option value="">자동으로 찾기</option>' + TECHS.map(([g, l]) => `<optgroup label="${g}">${l.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</optgroup>`).join('');
const grab = (F) => Object.fromEntries(Object.entries(F).map(([k, id]) => [k, $('#' + id).value.trim()])), fill = (F, o) => { for (const k in F) $('#' + F[k]).value = o?.[k] ?? ''; };
function people() { const P = LS.get('people', []), me = $('#pName').value.trim(); $('#plist').innerHTML = P.map((q, i) => `<button data-i="${i}" class="${q.name === me ? 'on' : ''}">${esc(q.name)}</button>`).join('') + (P.length ? '<button data-i="-1">새 사람</button>' : ''); $('#plist').hidden = !P.length; $('#pform summary').textContent = '레슨 인물 설정' + (me ? ': ' + me + ($('#pLevel').value ? ' · ' + $('#pLevel').value : '') : ''); }
$('#plist').onclick = (e) => { const i = e.target.dataset.i; if (i == null) return; fill(PF, +i < 0 ? {} : LS.get('people', [])[+i]); people(); if (+i < 0) $('#pName').focus(); };
$('#pform').onchange = people;
function saveForms() { A.who = grab(PF); A.info = { ...grab(IFM) }; if (A.who.name) { const { memo, ...q } = A.who; LS.set('people', [{ ...q }, ...LS.get('people', []).filter((x) => x.name !== q.name)].slice(0, 12)); LS.set('lastp', q.name); } }
function setMode(m) {
  if (A.kind === 'match') m = 'match'; else if (m === 'match') m = 'lesson';
  $('#swap').textContent = A.kind === 'match' ? '레슨 영상인가요? 레슨으로 바꾸기' : '경기 영상인가요? 경기 영상으로 바꾸기';
  A.mode = m; $$('#mode button').forEach((b) => b.classList.toggle('on', b.dataset.v === m)); const p = m === 'person', les = m === 'lesson'; $('#names').hidden = p || les; $('#iBoardW').hidden = m !== 'match'; $('#pform').hidden = m === 'match'; $('#isum').textContent = (m === 'match' ? '경기' : '레슨') + ' 정보(영상 소개에 들어갑니다)'; $('#iEv').hidden = $('#iNoteW').hidden = m !== 'match'; people(); $('#trow').hidden = $('#half').hidden = p; $('#snap').hidden = p || A.half; $('#turn').disabled = A.half; $('#half').setAttribute('aria-pressed', A.half); $('#half').textContent = A.half ? '네 모서리로 다시 지정' : '탁구대 한쪽이 화면에서 잘렸어요';
  $('#thint').textContent = p ? '탁구대가 안 보이는 레슨 영상용입니다. 자세와 스윙만 분석합니다. 다음 화면에서 분석할 사람을 고르세요.' : A.half ? '‘네트’라고 적힌 두 점은 네트가 탁구대 양 옆면과 만나는 곳에, 나머지 두 점은 보이는 쪽 끝 모서리에 놓으세요. 흰 네트 선이 실제 네트 윗선과 겹치면 맞습니다.' : (A.auto ? '탁구대로 보이는 곳에 네 점을 놓아 두었습니다. 윗면 모서리와 다르면 옮기고, ' : '네 점을 탁구대 윗면 모서리로 옮기고 ') + '흰 네트 선이 실제 네트 윗선과 겹치는지 보세요. 어긋나면 네트 양 끝의 작은 점도 맞춥니다.'; solve();
}
$('#mode').onclick = (e) => { if (e.target.dataset.v) setMode(e.target.dataset.v); };
$('#swap').onclick = () => { setKind(A.kind === 'match' ? 'lesson' : 'match'); head('table'); setMode(A.mode); toTop(true); };
$('#turn').onclick = () => { A.turn = !A.turn; A.net = {}; solve(); }; $('#reset').onclick = () => { if (A.half) A.hp = null; else resetPts(); A.net = {}; if (A.half) halfPts(); solve(); };
$('#half').onclick = () => { A.half = !A.half; A.net = {}; A.turn = false; if (A.half) halfPts(); setMode(A.mode); };
function halfPts() { A.hp ||= [[0.5, 0.78], [0.14, 0.62], [0.42, 0.5], [0.68, 0.6]].map(([x, y]) => [x * A.W, y * A.H]); }
function solve() {
  A.ord = null; let w = '';
  if (A.mode !== 'person') {
    const o = A.half ? E.orderHalf(A.hp, A.W, A.H, Object.entries(A.net).map(([s, p]) => ({ side: +s, x: p[0], y: p[1] }))) : E.orderCorners(A.pts, A.W, A.H, A.turn);
    if (o?.cal) { const net = Object.entries(A.net).map(([s, p]) => ({ side: +s, x: p[0], y: p[1] })); if (net.length && !A.half) o.cal = E.calibrate(o.corners, A.W, A.H, net) || o.cal; A.ord = o; $('#nLl').textContent = A.mode === 'lesson' ? '레슨생' : o.names.L; $('#nRl').textContent = o.names.R; if (o.cal.err > 14 * A.W / 1920) w = '네 점과 탁구대 모양이 잘 맞지 않습니다. 모서리를 다시 확인하거나 긴 변 바꾸기를 눌러 보세요.'; if (o.cal.cam[2] < 0.05) w = '카메라가 탁구대보다 낮게 계산됩니다. 모서리 위치를 다시 확인해 주세요.'; }
    else w = '네 점으로 탁구대를 계산할 수 없습니다. 모서리를 다시 맞춰 주세요.';
  }
  $('#twarn').textContent = w; $('#run').disabled = A.mode !== 'person' && !A.ord; drawTable();
}
const cor = () => A.half ? A.hp : A.pts;
const handles = () => A.mode === 'person' ? [] : [...cor().map((p, i) => ({ p, k: 'c' + i })), ...(A.ord ? (() => { const g = E.guideLines(A.ord.cal).net; return [{ p: g[1], k: 'n0', s: 1 }, { p: g[2], k: 'n1', s: 1 }]; })() : [])];
const fitW = (el) => { const w = el.clientWidth; if (!root.classList.contains('wide-on')) return w; const h = (turned ? innerWidth : innerHeight) - 58; return Math.min(w, Math.round(h * A.W / A.H)); };
function drawTable(act) {
  const cw = fitW(tc.parentNode); tc.style.width = root.classList.contains('wide-on') ? cw + 'px' : ''; const dpr = Math.min(3, devicePixelRatio || 1); tc.width = cw * dpr; tc.height = Math.round(cw * A.H / A.W * dpr); const k = tc.width / A.W; A.k = k / dpr; tx.setTransform(k, 0, 0, k, 0, 0); tx.drawImage(still, 0, 0, A.W, A.H); lines(tx, 1 / A.k);
  for (const h of handles()) { const r = (h.s ? 7 : 11) / A.k; tx.beginPath(); tx.arc(h.p[0], h.p[1], r, 0, 7); tx.lineWidth = 2.5 / A.k; tx.strokeStyle = h.s ? '#fff' : '#ffb02e'; tx.stroke(); tx.beginPath(); tx.arc(h.p[0], h.p[1], 1.6 / A.k, 0, 7); tx.fillStyle = '#fff'; tx.fill(); }
  const L = $('#loupe'); L.style.display = act ? 'block' : 'none'; if (act) { const x = L.getContext('2d'), z = 2.6 * k / dpr * 2; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, 240, 240); x.setTransform(z, 0, 0, z, 120 - act[0] * z, 120 - act[1] * z); x.drawImage(still, 0, 0, A.W, A.H); lines(x, 1 / z); x.setTransform(1, 0, 0, 1, 0, 0); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(104, 120); x.lineTo(114, 120); x.moveTo(126, 120); x.lineTo(136, 120); x.moveTo(120, 104); x.lineTo(120, 114); x.moveTo(120, 126); x.lineTo(120, 136); x.stroke(); L.style.left = act[0] * A.k < cw / 2 ? 'auto' : '8px'; L.style.right = act[0] * A.k < cw / 2 ? '8px' : 'auto'; }
}
function lines(x, u) {
  const pl = (p, close, c, w) => { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); if (close) x.closePath(); x.strokeStyle = c; x.lineWidth = w * u; x.stroke(); };
  if (A.mode === 'person') return;
  if (A.half) { x.fillStyle = '#fff'; x.font = `700 ${13 * u}px sans-serif`; x.textAlign = 'center'; for (const p of A.hp.slice(0, 2)) x.fillText('네트', p[0], p[1] + 27 * u); }
  if (!A.ord) { pl(cor(), true, '#ffb02e', 2); return; } const g = E.guideLines(A.ord.cal); pl(g.table, true, '#ffb02e', 1.6); pl(g.mid, false, 'rgba(255,255,255,.7)', 1); pl(g.net, false, '#fff', 1.6);
}
{ let h = null, o = null; const at = (e) => { const q = local(tc, e); return [q[0] * A.W, q[1] * A.H]; };
  tc.onpointerdown = (e) => { const p = at(e); let b = null; for (const q of handles()) { const d = Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) * A.k + (q.s ? 6 : 0); if (d < 44 && (!b || d < b.d)) b = { d, q }; } if (!b) return; e.preventDefault(); tc.setPointerCapture(e.pointerId); h = b.q.k; o = { p, s: b.q.p.slice() }; drawTable(o.s); };
  tc.onpointermove = (e) => { if (!h) return; const p = at(e), g = 0.6, q = [Math.max(0, Math.min(A.W, o.s[0] + (p[0] - o.p[0]) * g)), Math.max(0, Math.min(A.H, o.s[1] + (p[1] - o.p[1]) * g))]; if (h[0] === 'c') { cor()[+h[1]] = q; A.net = {}; } else A.net[h[1]] = q; solve(); drawTable(q); };
  tc.onpointerup = tc.onpointercancel = () => { h = null; drawTable(); };
}
addEventListener('resize', layout);

/* ---------- 4. 사람·관절 확인 ---------- */
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32]];
function bones(x, k, c, w, dot) { // 또렷한 관절은 실선, 가려져서 어림한 관절은 흐린 점선
  if (k.length < 35) k = [...k, [0, 0, 0], [0, 0, 0]]; x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round';
  for (const weak of [1, 0]) { x.beginPath(); x.globalAlpha = weak ? 0.45 : 1; x.setLineDash(weak ? [w * 0.6, w * 2.4] : []); for (const [a, b] of BONES) { const v = Math.min(k[a][2], k[b][2]); if (v < 0.2 || (v < 0.5) !== !!weak) continue; x.moveTo(k[a][0], k[a][1]); x.lineTo(k[b][0], k[b][1]); } x.stroke(); } x.setLineDash([]); x.globalAlpha = 1;
  const ne = k[34], hd = k[33]; if (ne[2] >= 0.3 && hd[2] >= 0.3 && k[11][2] >= 0.3 && k[12][2] >= 0.3) { // 목은 어깨 가운데에 잇고, 머리는 타원으로 그린다
    const nx = ne[0], ny = ne[1], d = Math.hypot(hd[0] - nx, hd[1] - ny), jx = nx + (hd[0] - nx) * 0.24, jy = ny + (hd[1] - ny) * 0.24; x.globalAlpha = Math.min(ne[2], hd[2]) < 0.5 ? 0.45 : 1; x.beginPath(); x.moveTo((k[11][0] + k[12][0]) / 2, (k[11][1] + k[12][1]) / 2); x.lineTo(jx, jy); x.stroke(); x.beginPath(); x.ellipse((jx + hd[0]) / 2, (jy + hd[1]) / 2, d * 0.38, d * 0.3, Math.atan2(hd[1] - ny, hd[0] - nx), 0, 7); x.stroke(); x.globalAlpha = 1; }
  if (dot) for (const j of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (k[j][2] >= 0.5) { x.beginPath(); x.arc(k[j][0], k[j][1], w * 1.15, 0, 7); x.fillStyle = '#fff'; x.fill(); }
}
const CLK = { L: '#ffb02e', R: '#6fe0ff', P: '#ffb02e' }, ids = () => A.mode === 'match' ? ['L', 'R'] : ['P'];
const who = (h) => h === 'P' ? stuName() : $('#n' + h).value.trim() || A.ord?.names[h] || h;
const view = () => ({ S: A.S, W: A.W, H: A.H });
const kc = $('#kc'), kx = kc.getContext('2d'); let kPlay = 0, kJob = 0;
function kStop() { kJob++; cancelAnimationFrame(kPlay); kPlay = 0; }
function kSay(m, p) { $('#kload').hidden = !m; if (m) { $('#kt').textContent = m; $('#kb').style.width = (p || 0) * 100 + '%'; } }
async function checkOpen() {
  const me = ++kJob, key = JSON.stringify([A.segs, A.mode]), geo = JSON.stringify([A.ord?.corners, A.mode]); setQual(LS.get('qual', 'hi')); const p = A.mode !== 'match';
  $('#khint').textContent = p ? '분석할 사람은 한 명입니다. 주황색 뼈대가 레슨생이 맞는지 보고, 다르면 레슨생을 누르세요. 다른 사람은 결과에 넣지 않습니다.' : '두 선수에게 뼈대가 제대로 그려졌는지 보세요. 다르면 아래에서 선수를 고르고 화면 속 그 사람을 누르세요.';
  $('#kwho').hidden = p; if (A.chk?.key === key) { if (A.chk.geo !== geo) { A.chk.geo = geo; propose(); } kShow(); return; }
  A.chk = null; $('#go').disabled = $('#kmove').disabled = true; $('#kshots').innerHTML = $('#kres').innerHTML = ''; kc.width = 960; kc.height = Math.round(960 * A.H / A.W); kx.drawImage(still, 0, 0, kc.width, kc.height);
  try {
    kSay('준비 중입니다.', 0); await initPose((m) => { if (me === kJob) kSay(m, 0.05); }, LS.get('cpu1', false));
    const cal = p && A.mode !== 'lesson' ? null : A.ord?.cal, ref = () => { const c = new Cam(A.W, A.H, A.S); c.push({ t: -1, canvas: still }, false); return c; }; // 탁구대를 맞춘 장면이 기준
    const N = 6, T = total(), shots = []; for (let i = 0; i < N; i++) {
      if (me !== kJob) return; kSay(`장면 ${i + 1}/${N}에서 사람과 관절을 찾는 중입니다.`, (i + 0.5) / N); let t = (i + 0.5) / N * T; for (const [a, b] of A.segs) { if (t <= b - a) { t += a; break; } t -= b - a; }
      for await (const fr of A.src.frames(t, t + 0.2, 60)) {
        const c = document.createElement('canvas'); c.width = 960; c.height = Math.round(960 * A.H / A.W); fr.draw(c.getContext('2d'), 0, 0, A.W * A.S, A.H * A.S, c.width, c.height); let M = null; if (cal) { const c0 = ref(), m = c0.push(fr, false); if (c0.T.ok) M = m; } // 카메라가 그대로면 바로 맞는다
        const D = await detectPeople(fr, view()), ppl = [], top = Math.max(1, ...D.map((q) => q.h));
        const seat = (q) => cal && Math.max(fits(cal, 'L', inRef(M, q)), fits(cal, 'R', inRef(M, q))) > 0.06; // 멀리 있어 작게 찍힌 건너편 선수도 탁구대 끝자리에 있으면 남긴다
        for (const d of D.filter((q) => q.h > 0.16 * top || q.h > 0.12 * A.H || seat(q)).slice(0, 8)) ppl.push({ box: { x: d.x, y: d.y, w: d.w, h: d.h }, sig: d.sig, k: await poseAt(fr, d, view()) }); shots.push({ t: fr.t, c, ppl, M, lost: !!cal && !M }); break;
      } await pause();
    }
    const lost = shots.filter((q) => q.lost); if (lost.length && me === kJob) { // 카메라가 선수를 따라 움직인 영상: 기준 장면부터 차례로 따라가 장면마다 화면이 얼마나 옮겨졌는지 구한다(최대 45초 분량)
      const t0 = A.segs[0][0] + Math.min(0.5, (A.segs[0][1] - A.segs[0][0]) / 2), end = Math.min(lost[lost.length - 1].t, t0 + 45), cam = ref(); let n = 0, bad = 0, j = 0;
      if (end > t0) for await (const fr of A.src.frames(t0, end + 0.05, 15)) { if (me !== kJob) return; const m = cam.push(fr, false); n++; if (!cam.T.ok) bad++; while (j < lost.length && lost[j].t <= fr.t + 0.035) { if (lost[j].t >= t0 && bad <= 0.2 * n) lost[j].M = m; j++; } if (n % 15 === 0) { kSay('카메라가 움직인 만큼 맞추는 중입니다.', (fr.t - t0) / (end - t0)); await pause(); } }
    }
    for (const q of shots) for (const p of q.ppl) { p.rb = inRef(q.M, p.box); p.kr = q.M ? p.k.map(([x, y, v]) => [...toRef(q.M, x, y), v]) : p.k; }
    if (me !== kJob) return; A.chk = { key, geo, shots, G: groupPeople(shots), pick: {}, pin: {}, si: 0, cur: ids()[0], mv: null }; propose(); kSay(''); kShow();
  } catch (e) { if (me !== kJob) return; console.error(e); kSay(''); $('#kres').innerHTML = `<p class="warn">사람을 찾는 기능을 시작하지 못했습니다. ${esc(e.message || e)}</p>`; }
}
/** 화면의 점이 탁구대(윗면에서 바닥까지의 덩어리) 안에 있는가. 기준 장면 좌표. */
function behindTable(cal, x, y) {
  let H = cal._hull; if (!H) { const P = []; for (const X of [0, E.TL]) for (const Y of [0, 1.525]) for (const Z of [0.05, -0.76]) { const q = E.project(cal.P, [X, Y, Z]); if (q[2] > 0.3) P.push([q[0], q[1]]); } P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = []; for (const q of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (const q of P.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } H = lo.slice(0, -1).concat(up.slice(0, -1)); try { Object.defineProperty(cal, '_hull', { value: H, enumerable: false, configurable: true }); } catch (e) {} }
  if (H.length < 3) return false; let s = 0; for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (Math.abs(c) < 1e-9) continue; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } return true;
}
/** 이 사람 상자가 탁구대 h쪽 끝에 선 선수로 보이는 정도(0~1): 그 자리에 선 170cm 사람이 화면에 보일 크기·위치와 견준다. 옆에 앉은 사람·지나가는 사람·옆 탁구대 선수를 거른다. */
function fits(cal, h, b) {
  const hid = behindTable(cal, b.x + b.w / 2, b.y + 0.92 * b.h); /* 상자 아래쪽이 탁구대에 걸리면 다리가 탁구대에 가린 것 */ let best = 0; for (const d of [0.3, 0.9, 1.6, 2.5]) for (const y of [-0.8, 0, 0.76, 1.52, 2.3]) { const X = h === 'L' ? -d : E.TL + d, f = E.project(cal.P, [X, y, -0.76]), t = E.project(cal.P, [X, y, 0.9]); if (f[2] < 0.3 || t[2] < 0.3) continue; const H = f[1] - t[1]; if (H < 10) continue; const e = Math.hypot(b.x + b.w / 2 - t[0], 0.7 * (b.y - t[1])) / H, z = Math.log(Math.min(1.15, b.h / H) ), cut = b.h < H ? (hid ? 0.18 : 0.5) * z : 2.5 * Math.log(b.h / H); best = Math.max(best, Math.exp(-((e / 0.3) ** 2) - (cut / 0.35) ** 2) * (d > 2 ? 0.8 : 1)); } return best;
}
function propose() { // 첫 제안: 시합은 탁구대 양쪽 선수, 레슨은 가장 크고 많이 움직이는 한 사람
  const C = A.chk, G = C.G, n = C.shots.length; C.pin = {}; C.pick = {}; C.mv = null; const gain = (g) => g.h * g.v * (0.4 + g.n / n) * (1 + 1.5 * Math.min(0.6, g.move));
  if (A.mode === 'match') {
    const S = E.locatePlayers(C.shots.map((s) => ({ t: s.t, people: s.ppl.flatMap((p) => ['L', 'R'].map((side) => ({ side, k: p.kr || p.k }))) })), A.ord.cal), by = new Map(C.shots.flatMap((s) => s.ppl.map((p) => [p.kr || p.k, p.id])));
    const V = { L: {}, R: {} }; for (const h of 'LR') for (const q of S[h]) { const id = by.get(q.k); V[h][id] = (V[h][id] || 0) + (q.feet ? 1 : 0.5); }
    for (const h of 'LR') { const o = h === 'L' ? 'R' : 'L'; let b = null; for (const g of G) { const sc = g.m.reduce((s, m) => s + fits(A.ord.cal, h, m.p.rb || m.p.box), 0) / n * (1 + Math.min(0.6, g.move)) * (1 + 0.3 * (V[h][g.id] || 0) / n); if (sc < 0.02) continue; if (C.pick[o] !== g.id && (!b || sc > b.sc)) b = { sc, id: g.id }; } if (b) C.pick[h] = b.id; }
  } else { // 레슨생: 탁구대 끝에 서 있고, 장면마다 팔 모양이 많이 바뀌는 사람(공을 넣어 주는 코치보다 많이 움직인다)
    const arm = (g) => { const v = g.m.map(({ p: { k, box } }) => [15, 16].flatMap((j) => k[j][2] > 0.4 ? [[(k[j][0] - (k[11][0] + k[12][0]) / 2) / box.h, (k[j][1] - (k[11][1] + k[12][1]) / 2) / box.h]] : [null])); let d = 0, m = 0; for (let i = 1; i < v.length; i++) for (const j of [0, 1]) if (v[i][j] && v[i - 1][j]) { d += Math.hypot(v[i][j][0] - v[i - 1][j][0], v[i][j][1] - v[i - 1][j][1]); m++; } return m ? d / m : 0; };
    const sc = new Map(G.map((g) => { const pos = A.mode === 'lesson' ? 0.02 + g.m.reduce((s, m) => s + Math.max(fits(A.ord.cal, 'L', m.p.rb || m.p.box), fits(A.ord.cal, 'R', m.p.rb || m.p.box)), 0) / g.n : 1; return [g, Math.sqrt(g.h) * g.v * (g.n / n) * pos * (0.3 + 4 * Math.min(0.4, arm(g)) + Math.min(0.6, g.move)) * (A.mode === 'lesson' ? 1 : g.h ** 0.5)]; }));
    const g = G.slice().sort((a, b) => sc.get(b) - sc.get(a))[0]; if (window.__dbg0) console.warn(JSON.stringify([...sc].map(([g, v]) => [g.id, v, arm(g), g.move]))); if (g) C.pick.P = g.id; }
  adopt();
}
/** 시합: 장면마다 탁구대 양 끝자리에 가장 잘 맞는 두 사람을 먼저 정한다. 옷 색·크기로 묶은 것(G)은 건너편 선수가 웅크리거나 가려질 때마다 끊기므로, 자리로 이어 준다. 손으로 짚은 것(pin)이 항상 먼저다. */
function adopt() {
  const C = A.chk; C.auto = {}; if (A.mode !== 'match' || !A.ord?.cal) return; const cal = A.ord.cal;
  const side = (b) => (b.x < 2 || b.x + b.w > A.W - 2) && b.w < 0.3 * b.h ? 0.35 : 1, F = (h, p) => fits(cal, h, p.rb || p.box) * side(p.box); // 화면 옆에 잘린 사람은 덜 믿는다
  const at = (s, w) => { let best = { v: 0, L: null, R: null }; for (const a of [null, ...s.ppl]) for (const b of [null, ...s.ppl]) { if (a && a === b) continue; const fa = a ? w('L', a) : 0, fb = b ? w('R', b) : 0; if ((a && (fa < 0.07 || F('L', a) < 0.5 * F('R', a))) || (b && (fb < 0.07 || F('R', b) < 0.5 * F('L', b)))) continue; if (fa + fb > best.v) best = { v: fa + fb, L: a, R: b }; } return best; };
  let S = C.shots.map((s) => at(s, F)); const sg = { L: S.map((q) => q.L?.sig).filter(Boolean), R: S.map((q) => q.R?.sig).filter(Boolean) }, med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  S = C.shots.map((s) => at(s, (h, p) => F(h, p) * (sg[h].length > 2 ? 1.3 - Math.min(0.9, med(sg[h].map((a) => sigD(a, p.sig)))) : 1))); // 그 자리에 자주 선 사람과 옷 색이 가까우면 조금 더 믿는다
  for (const h of 'LR') { const n = new Map(); S.forEach((q) => { if (q[h]) n.set(q[h].id, (n.get(q[h].id) || 0) + 1); }); if (!n.size) continue; C.auto[h] = Object.fromEntries(S.map((q, si) => [si, q[h]]).filter((q) => q[1])); const o = h === 'L' ? 'R' : 'L', top = [...n].sort((a, b) => b[1] - a[1]).find(([id]) => id !== C.pick[o] || h === 'L'); if (top) C.pick[h] = top[0]; }
  if (C.pick.L != null && C.pick.L === C.pick.R) delete C.pick.R;
}
const mean0 = (a) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
const found = (h, si) => { const C = A.chk, taken = (p) => Object.entries(C.pin).some(([o, q]) => o !== h && q[si] === p); if (C.pin[h]?.[si]) return C.pin[h][si]; const a = C.auto?.[h]?.[si]; if (a && !taken(a)) return a; const o = h === 'L' ? 'R' : 'L'; return C.shots[si].ppl.find((p) => p.id === C.pick[h] && !taken(p) && C.auto?.[o]?.[si] !== p); }; // 손으로 짚은 것 → 탁구대 자리로 정한 것 → 옷 색·크기로 묶은 것
function kShow() {
  const C = A.chk; if (!C) return; kStop(); C.play = false; const need = ids();
  $('#kwho').innerHTML = need.map((h) => `<button data-h="${h}" class="${C.cur === h ? 'on' : ''}">${esc(who(h))}</button>`).join('');
  $('#kshots').innerHTML = C.shots.map((s, i) => { const m = need.filter((h) => !found(h, i)).length; return `<button data-i="${i}" class="${i === C.si ? 'on' : ''}" aria-label="장면 ${i + 1}"><b class="${m ? 'no' : ''}">${m ? '못 찾음' : mmss(s.t)}</b></button>`; }).join(''); $$('#kshots button').forEach((b, i) => { const c = document.createElement('canvas'); c.width = 200; c.height = Math.round(200 * A.H / A.W); c.getContext('2d').drawImage(C.shots[i].c, 0, 0, c.width, c.height); b.prepend(c); });
  $('#kres').innerHTML = need.map((h) => { const S = C.shots.map((s, i) => found(h, i)).filter(Boolean), r = C.mv?.rel[h] || reliability(S.map((p, i) => ({ t: i, k: p.k }))); return `<h2>${esc(who(h))}</h2><p>${verdict(r, S.length, C.shots.length, !!C.mv)}</p>${S.length ? partsHtml(r) : ''}`; }).join('');
  const any = need.some((h) => C.pick[h] != null || Object.keys(C.pin[h] || {}).length); $('#go').disabled = !any; $('#kmove').disabled = !any; $('#kmove').textContent = '2초 움직여 보며 확인'; kDraw();
}
const ST = { good: '잘 잡힘', part: '일부 가림', none: '거의 안 보임' };
const partsHtml = (r) => `<div class="parts">${r.parts.map((p) => `<div class="${p.state}"><span>${p.name}</span><i style="--v:${Math.round(p.ok * 100)}%"></i><span>${ST[p.state]}</span></div>`).join('')}</div>`;
function verdict(r, n, N, mv) {
  if (!n) return '이 사람을 찾지 못했습니다. 화면에서 그 사람을 눌러 주세요.'; const a = `${N}장면 가운데 ${n}장면에서 찾았습니다.`, [head, arm, hip, foot] = r.parts, w = [];
  if (arm.state !== 'good') w.push('팔이 자주 가려져 스윙 수와 손 속도가 덜 정확합니다.'); if (hip.state !== 'good') w.push('골반이나 무릎이 가려져 무릎 각도와 상체 숙임은 참고만 하세요.'); else if (foot.state !== 'good') w.push('발이 탁구대에 가려져 앞뒤 위치와 발 너비는 어림한 값입니다.'); if (n < N * 0.6) w.push('못 찾은 장면을 눌러 그 사람을 직접 짚어 주세요.');
  if (mv) w.push(r.bad.length ? `움직임 확인에서 ${r.bad.length}번 흔들렸습니다.` : r.n ? '움직임 확인에서 튀는 관절이 없었습니다.' : '움직임 확인에서 따라가지 못했습니다. 다른 장면으로 다시 확인해 주세요.'); return a + ' ' + (w.length ? w.join(' ') : '관절이 고르게 잡혀 그대로 분석해도 됩니다.');
}
function kDraw(img, sk) {
  const C = A.chk; if (!C) return; const cw = fitW(kc.parentNode); kc.style.width = root.classList.contains('wide-on') ? cw + 'px' : ''; const dpr = Math.min(3, devicePixelRatio || 1), w = Math.round(cw * dpr), h = Math.round(cw * A.H / A.W * dpr); if (kc.width !== w || kc.height !== h) { kc.width = w; kc.height = h; } const k = w / A.W, u = dpr / k; kx.setTransform(1, 0, 0, 1, 0, 0); kx.drawImage(img || C.shots[C.si].c, 0, 0, w, h); kx.setTransform(k, 0, 0, k, 0, 0);
  if (sk) { for (const q of sk) bones(kx, q.k, CLK[q.side], 2.6 * u, true); return; }
  const mine = new Map(ids().map((h) => [found(h, C.si), h]).filter(([p]) => p));
  for (const p of C.shots[C.si].ppl) { const h = mine.get(p), b = p.box; kx.strokeStyle = h ? CLK[h] : 'rgba(255,255,255,.75)'; kx.lineWidth = (h ? 2.2 : 1.4) * u; kx.setLineDash(h ? [] : [5 * u, 5 * u]); kx.strokeRect(b.x, b.y, b.w, b.h); kx.setLineDash([]); if (h) { bones(kx, p.k, CLK[h], 2.6 * u, true); kx.font = `700 ${13 * u}px sans-serif`; kx.textAlign = 'left'; const t = who(h), tw = kx.measureText(t).width + 12 * u, y = Math.max(0, b.y - 21 * u); kx.fillStyle = CLK[h]; kx.fillRect(b.x, y, tw, 21 * u); kx.fillStyle = '#1d1300'; kx.fillText(t, b.x + 6 * u, y + 15 * u); } }
}
kc.onclick = (e) => {
  const C = A.chk; if (!C || C.play) { if (C?.play) kShow(); return; } const [ex, ey] = local(kc, e), p = boxAt(C.shots[C.si].ppl, ex * A.W, ey * A.H); if (!p) { toast('여기서는 사람을 찾지 못했습니다. 점선 상자 안을 누르거나 다른 장면을 고르세요.'); return; }
  const h = C.cur, g = C.G[p.id], o = ids().find((x) => x !== h), was = C.pick[h]; C.mv = null; if (found(h, C.si) === p) return;
  if (o && found(o, C.si) === p) { [C.pick[h], C.pick[o]] = [C.pick[o], C.pick[h]]; [C.pin[h], C.pin[o]] = [C.pin[o], C.pin[h]]; if (C.auto) [C.auto[h], C.auto[o]] = [C.auto[o], C.auto[h]]; } // 두 선수를 서로 바꾼다
  else if (g.n >= 2 && g.id !== was) { C.pick[h] = g.id; C.pin[h] = {}; if (C.auto) delete C.auto[h]; } else { (C.pin[h] ||= {})[C.si] = p; C.pick[h] ??= p.id; } kShow();
};
$('#kwho').onclick = (e) => { if (e.target.dataset.h) { A.chk.cur = e.target.dataset.h; kShow(); } };
$('#kshots').onclick = (e) => { const b = e.target.closest('button'); if (b) { A.chk.si = +b.dataset.i; kShow(); } };
const HZ = { hi: { person: 30, lesson: 30, match: 20 }, lo: { person: 15, lesson: 15, match: 8 } };
function setQual(q) { A.qual = q; LS.set('qual', q); $$('#qual button').forEach((b) => b.classList.toggle('on', b.dataset.v === q)); const r = LS.get('rate_' + A.mode + '_' + q, null), T = total(); $('#qhint').textContent = `관절을 1초에 ${HZ[q][A.mode]}번 찾습니다.` + (r ? ` 약 ${T * r < 60 ? Math.max(5, Math.round(T * r / 5) * 5) + '초' : Math.round(T * r / 60) + '분'} 걸립니다.` : q === 'hi' ? ' 오래 걸리면 빠름으로 바꿔 보세요.' : ' 빠른 스윙은 덜 정확할 수 있습니다.'); }
$('#qual').onclick = (e) => { if (e.target.dataset.v) setQual(e.target.dataset.v); };
const inRef = (M, b) => { if (!M) return b; const q = toRef(M, b.x + b.w / 2, b.y); return { x: q[0] - b.w / 2, y: q[1], w: b.w, h: b.h }; }; // 지금 화면의 상자를 '탁구대를 맞춘 장면' 좌표로
const fitAt = (h) => (b) => { const M = A.camM, q = M ? toRef(M, b.x + b.w / 2, b.y) : null; return fits(A.ord.cal, h, q ? { x: q[0] - b.w / 2, y: q[1], w: b.w, h: b.h } : b); };
const near = (h) => (b) => { const M = A.camM, q = M ? toRef(M, b.x + b.w / 2, b.y) : null; return fits(A.ord.cal, h, q ? { x: q[0] - b.w / 2, y: q[1], w: b.w, h: b.h } : b) > 0.04; };
function follower() { // 확인 단계에서 고른 사람을 따라가는 추적기
  const C = A.chk, T = {}, all = {}; for (const h of ids()) { const m = C.shots.map((s, i) => ({ s, p: found(h, i) })).filter((q) => q.p); if (!m.length) continue; all[h] = m; T[h] = { sigs: m.map((q) => q.p.sig), seeds: m.map((q) => ({ t: q.s.t, box: q.p.box })) }; }
  if (A.mode === 'match') { const sg = Object.values(all).flatMap((m) => m.map((q) => q.p.sig)), sd = (h) => T[h].seeds; for (const h in T) { T[h].sigs = sg; T[h].seeds = sd(h); T[h].inSide = near(h); T[h].fit = fitAt(h); } } // 게임마다 자리를 바꾸므로 색은 두 선수 것을 함께 보고, 자리는 탁구대 어느 쪽인지로 본다
  if (A.mode === 'lesson' && T.P) { const f = (h) => all.P.reduce((s, q) => s + fits(A.ord.cal, h, q.p.box), 0) / all.P.length, l = f('L'), r = f('R'); if (Math.max(l, r) > 0.15) T.P.inSide = near(l > r ? 'L' : 'R'); }
  return new Follower(T, { pose: (f, b) => poseAt(f, b, view()), detect: (f) => detectPeople(f, view()) });
}
$('#kmove').onclick = async () => {
  const C = A.chk; if (C.play) { kShow(); return; } const me = ++kJob, t0 = C.shots[C.si].t, end = A.segs.find(([a, b]) => t0 >= a - 0.1 && t0 <= b + 0.1)?.[1] ?? A.src.dur, a = Math.max(0, Math.min(t0, end - 2)), F = follower(), fr2 = [], per = Object.fromEntries(ids().map((h) => [h, []])); let n = 0; kSay('2초를 이어서 따라가 보는 중입니다.', 0); $('#kmove').disabled = $('#go').disabled = true;
  try { for await (const fr of A.src.frames(a, a + 2, 15)) { if (me !== kJob) return; n++; const o = await F.step(fr), c = document.createElement('canvas'); c.width = 720; c.height = Math.round(720 * A.H / A.W); fr.draw(c.getContext('2d'), 0, 0, A.W * A.S, A.H * A.S, c.width, c.height); fr2.push({ t: fr.t, c, o }); for (const q of o) per[q.side].push({ t: fr.t, k: q.k }); kSay('2초를 이어서 따라가 보는 중입니다.', (fr.t - a) / 2); await pause(); } } catch (e) { console.error(e); toast('움직임 확인을 하지 못했습니다.'); kSay(''); kShow(); return; }
  if (me !== kJob) return; C.mv = { rel: Object.fromEntries(ids().map((h) => [h, reliability(per[h], n)])) }; kSay(''); kShow(); if (!fr2.length) return; C.play = true; $('#kmove').textContent = '멈추고 장면으로 돌아가기'; const s0 = performance.now(), d = fr2[fr2.length - 1].t - fr2[0].t + 0.07;
  const run = () => { if (!C.play || step !== 'check') return; const t = ((performance.now() - s0) / 1000 * 0.6) % d + fr2[0].t; let q = fr2[0]; for (const f of fr2) if (f.t <= t) q = f; kDraw(q.c, q.o); kPlay = requestAnimationFrame(run); }; run();
};

/* ---------- 5. 분석 ---------- */
$('#stop').onclick = () => { A.stop = true; };
$('#snap').onclick = () => { const b = $('#snap'); b.disabled = true; b.textContent = '맞추는 중…'; setTimeout(() => { const s = snapNow(); b.disabled = false; b.textContent = '흰 선에 자동으로 맞추기'; toast(s ? `흰 선에 맞췄습니다. 선의 ${Math.round(s.seen * 100)}%가 겹칩니다.` : '흰 선을 또렷이 찾지 못했습니다. 네 점을 조금 더 가까이 놓고 다시 눌러 주세요.'); }, 30); };
$('#run').onclick = () => { if (A.mode !== 'person' && A.snapped !== JSON.stringify(A.pts)) snapNow(); saveForms(); LS.set('nL', $('#nL').value.trim()); LS.set('nR', $('#nR').value.trim()); show('check'); };
$('#go').onclick = () => analyze().catch((e) => { console.error(e); A.busy = false; show('check'); sheet(`<h2>분석하지 못했습니다</h2><p>${esc(e.message || e)}</p><button id="ok">확인</button>`, (c) => { c.querySelector('#ok').onclick = closeSheet; }); });
document.addEventListener('visibilitychange', () => { if (document.hidden && A.busy) A.hid = true; else if (A.hid) { A.hid = false; lock(); toast('분석을 이어서 합니다.'); } });
let wl = null; async function lock() { try { wl = await navigator.wakeLock?.request('screen'); } catch {} }
const day = (d) => { const p = (v) => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }; const today = () => day(new Date());
const snapOk = (s) => s && s.cal.cam[2] > 0.05 && s.seen > 0.5 && s.moved < (A.ord.cal.f > 3.6 * A.W ? 0.12 : s.seen > 0.65 ? 0.08 : 0.04) * A.W;
/** 지금 장면 하나로 네 점을 흰 선에 붙인다. 한 모서리가 사람에 가려 어림으로 놓았어도 나머지 선으로 자리를 찾는다. */
function snapNow() { if (!A.ord || A.half || Object.keys(A.net).length) return null; try { const s = E.snapBest(still.getContext('2d').getImageData(0, 0, A.W, A.H), A.ord.corners, 0.03); if (!snapOk(s)) return null; A.pts = s.corners.map((p) => p.slice(0, 2)); solve(); if (A.ord && Math.abs(Math.log(A.ord.cal.f / s.cal.f)) > 0.15) { A.ord.cal = { ...A.ord.cal, ...s.cal, corners: s.corners }; drawTable(); } A.snapped = JSON.stringify(A.pts); return s; } catch (e) { console.warn(e); return null; } }
/** 여러 장면을 함께 보며 탁구대 네 모서리를 몇 픽셀 안으로 다시 맞춘다. 맞춘 결과가 의심스러우면 사용자가 놓은 자리를 그대로 쓴다. */
function refine(im) {
  if (A.half || Object.keys(A.net).length || !im.length) return null; try { const s = E.snapBest(im, A.ord.corners, 0.03); if (window.__dbg) console.warn('snap', s && JSON.stringify([im.length, s.seen, s.moved, s.sides, s.corners])); return snapOk(s) ? s : null; } catch (e) { console.warn(e); return null; }
}
async function analyze() {
  if (A.busy) return; A.busy = true; A.stop = false; const Fo = follower(), C = A.chk; show('run'); lock();
  const person = A.mode === 'person', les = A.mode === 'lesson', T = total(), t0 = performance.now(), src = A.src, hz = HZ[A.qual][A.mode], maxFps = person ? hz + 1 : 62, S = A.S; let fps = Math.min(src.fps, 62), cal = person ? null : A.ord.cal, snap = null;
  const pv = $('#pv'), px = pv.getContext('2d'); pv.width = 960; pv.height = Math.round(960 * A.H / A.W); const pk = 960 / A.W;
  $('#pt').textContent = '준비 중'; $('#ps').textContent = ''; $('#pb').style.width = '0'; await pause();
  const cam = new Cam(A.W, A.H, S), brain = warm(); brain.catch(() => {}); cam.push({ t: -1, canvas: still }, false); // 탁구대를 맞춘 장면이 기준
  if (!person) { await initBall(); const im = [{ im: still.getContext('2d').getImageData(0, 0, A.W, A.H), M: [1, 0, 0, 0] }], c2 = new Cam(A.W, A.H, S), cv = document.createElement('canvas'); cv.width = A.W; cv.height = A.H; const cx = cv.getContext('2d', { willReadFrequently: true }); c2.push({ t: -1, canvas: still }, false);
    const [a, b] = A.segs[0], step = Math.max(0.5, Math.min(6, (b - a) / 6)); for (let i = 1; i < 6; i++) { const t = a + 0.5 + i * step; if (t > b) break; for await (const fr of src.frames(t, t + 0.2, 60)) { const M = c2.push(fr, false); if (c2.T.ok) { fr.draw(cx, 0, 0, A.W * S, A.H * S, A.W, A.H); im.push({ im: cx.getImageData(0, 0, A.W, A.H), M }); } break; } }
    snap = refine(im); if (snap) cal = snap.cal; }
  const B = person ? null : new BallPipe(cal, A.W, A.H, S, fps), Hd = new Hide(cal, cam);
  const per = Object.fromEntries(ids().map((h) => [h, []])), tms = [], cuts = []; let nextPose = -1, done = 0, frames = 0, lastUi = 0, lastPv = 0, ppl = [], tB = 0, tP = 0, tC = 0; A.t1 = performance.now(); let lastT = null;
  for (let si = 0; si < A.segs.length && !A.stop; si++) {
    const [a, b] = A.segs[si]; B?.reset(); Fo.cut(); if (si) cuts.push((A.segs[si - 1][1] + a) / 2 * fps); nextPose = -1;
    if (si && a - lastT > 0.5) { for await (const fr of src.frames(a, a + 0.2, 60)) { cam.push(fr, false); break; } if (!cam.T.ok) for await (const fr of src.frames(Math.max(lastT, a - 40), a, 3)) { cam.push(fr, false); if (A.stop) break; } } // 떨어진 구간: 그사이 카메라가 움직였으면 따라가서 잇는다
    for await (const fr of src.frames(a, b, maxFps)) {
      if (A.stop) break; let t = performance.now(); lastT = fr.t; const M = A.camM = cam.push(fr); tC += performance.now() - t; t = performance.now(); if (B) { await B.push(fr, M); if (B.jumped() && A.mode === 'match') { Fo.cut(); nextPose = -1; } }
      tB += performance.now() - t; frames++; Hd.back(fr.t);
      if (fr.t >= nextPose) { nextPose = Math.max(nextPose + 1 / hz, fr.t + 0.5 / hz); t = performance.now(); ppl = await Fo.step(fr); tms.push(fr.t); for (const p of ppl) { const q = { t: fr.t, k: p.k }; per[p.side].push(q); Hd.see(q); } tP += performance.now() - t; }
      const now = performance.now();
      if (now - lastPv > 300) { lastPv = now; fr.draw(px, 0, 0, A.W * S, A.H * S, pv.width, pv.height); px.save(); px.scale(pk, pk); for (const p of ppl) bones(px, p.k, CLK[p.side], 3 / pk); if (B) { px.strokeStyle = '#fff'; px.lineWidth = 2 / pk; for (const [, c] of B.out.slice(-9)) for (const z of c) if (z.p[2] > 0.9) { const v = toView(M, z.p[0], z.p[1]); px.beginPath(); px.arc(v[0], v[1], 7 / pk, 0, 7); px.stroke(); } } px.restore(); }
      if (now - lastUi > 150) { lastUi = now; const d = done + fr.t - a, r = (now - A.t1) / 1000 / Math.max(0.3, d); $('#pb').style.width = Math.min(100, d / T * 100) + '%'; $('#pt').textContent = Math.min(99, Math.floor(d / T * 100)) + '%'; $('#ps').textContent = d > 1.5 ? `약 ${mmss(Math.max(1, (T - d) * r))} 남았습니다.` : person ? '고른 사람을 따라가고 있습니다.' : '공과 고른 사람을 따라가고 있습니다.'; await pause(); }
    }
    done += b - a;
  }
  A.camM = null; const quit = () => { wl?.release?.().catch(() => {}); wl = null; A.busy = false; };
  if (A.stop) { quit(); show('check'); toast('분석을 중지했습니다.'); return; }
  $('#pt').textContent = '정리 중'; $('#ps').textContent = '공의 움직임을 계산하고 있습니다.'; await pause();
  const base = { kind: 'tt_mobile', v: 3, id: Date.now(), at: new Date().toISOString(), video: A.file.name, ...(A.yt ? { yt: A.yt.url } : {}), mode: A.mode, segs: A.segs, W: A.W, H: A.H, pose: poseKind(), hz, read: src.kind, dim: `${src.w}×${src.h}`, vfps: src.fps, ms: { cam: tC / frames, ball: tB / frames, pose: tP / Math.max(1, tms.length), frames }, track: { det: Fo.nDet, fixed: Fo.sw }, cam: cam.log.map((q) => q.map((v, i) => Math.round(v * [1e4, 1e6, 1e6, 100, 100][i]) / [1e4, 1e6, 1e6, 100, 100][i])), snap: snap ? { moved: snap.moved, seen: snap.seen } : null };
  const hidden = Hd.finish(), rel = {}; for (const h in per) { const raw = per[h], occ = Array.from({ length: 33 }, (_, j) => raw.length ? raw.filter((q) => q.k[j][2] < 0.35 || q.hid?.has(j)).length / raw.length : null), s = polish(raw); if (s.info) s.info.jit = null; rel[h] = { ...reliability(s, tms.length), spike: s.info?.spike || 0, fill: s.info?.fill || 0, occ }; per[h] = s; }
  const L = A.who || {}, me = per.P && E.summarizePerson({ series: per.P, hz, dur: T, height: (+L.height || 170) / 100 }), occP = rel.P?.occ;
  const ref = (s) => s.map((q) => { const M = camAt(cam.log, q.t); return { t: q.t, k: q.k.map((p) => [...toRef(M, p[0], p[1]), p[2]]) }; }), flat = (s, n = 35) => s.map((q) => [Math.round(q.t * 1e4) / 1e4, q.k.slice(0, n).flatMap((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(p[2] * 100) / 100])]);
  let R; const errs = [];
  if (person) R = { ...base, names: { P: '' }, rel, person: me };
  else {
    let side = null; if (les) { const u = C.shots.map((s, i) => found('P', i)).filter(Boolean).map((p) => E.alongTable(cal, p.box)); side = (u.length ? E.median(u) : 1) < 0.5 ? 'L' : 'R'; per[side] = per.P; delete per.P; rel[side] = rel.P; delete rel.P; }
    const RF = Object.fromEntries(Object.entries(per).map(([h, s]) => [h, ref(s)])); let N = les ? { L: '상대', R: '상대', [side]: stuName() } : { L: $('#nL').value.trim() || A.ord.names.L, R: $('#nR').value.trim() || A.ord.names.R };
    const gk = B.regrid(); fps /= gk; for (let i = 0; i < cuts.length; i++) cuts[i] /= gk;
    const cam3 = { P: cal.P, f: cal.f, fps, dur: src.dur, W: A.W, H: A.H }, allCuts = [...cuts, ...B.cuts()].sort((x, y) => x - y), ballJob = { job: 'ball', ...cam3, frames: await B.frames(), cuts: allCuts }; if (window.__dbg) A.dbg = { ballJob, RF };
    const res = await think(ballJob); $('#ps').textContent = les ? '스윙을 분석하고 있습니다.' : '랠리와 득점, 기술을 분석하고 있습니다.'; await pause();
    let bd = null; if (!les && $('#iBoard').checked) try { bd = await readBoards({ ...ballJob, frames: null, res, names: N }); } catch (e) { console.error(e); errs.push('점수판: ' + e.message); }
    const mjob = { job: 'match', ...(bd?.found ? { boards: bd.boards, board_how: bd.how, board_names: bd.names } : {}), ...cam3, res, cuts: allCuts, poses: les ? {} : { L: flat(RF.L || []), R: flat(RF.R || []) }, occ: { L: rel.L?.occ, R: rel.R?.occ }, pose_ok: { L: rel.L?.score ?? 0, R: rel.R?.score ?? 0 }, names: N, video: A.file.name, title: A.info?.title || '', info: A.info || null, date: A.info?.date || today() }, out = await think(mjob); if (bd?.found) { N = out.tl.names; out.board = { found: bd.found, samples: bd.samples, took: bd.took }; } A.mjob = les ? null : mjob;
    const sum = sumOf(res, out, RF, cal, { fps, dur: T, n: tms.length, scale: E.scaleOf(A.ord.corners) }); sum.raw = per; if (les) { delete me.series; sum.hits = res.shots.filter((q) => q.h === side).map((q) => q.t); }
    R = { ...base, names: N, rel, sum, info: A.info || null, ...(les ? { stu: side, swing: me } : { out }) }; R.cal = { P: cal.P, f: cal.f, corners: snap?.corners || A.ord.corners };
  }
  if (les || person) { const s = per[R.stu || 'P'], past = await pastLessons(L.name); $('#ps').textContent = '스윙과 자세를 코치 기준으로 분석하고 있습니다.'; await pause();
    try { if (s.length > 20) R.lesson = await think({ job: 'lesson', person: { ...L, techs: L.tech ? [L.tech] : null, name: stuName(), hand: { 오른손: 'R', 왼손: 'L' }[L.hand] || '' }, series: flat(person ? ref(s) : ref(s)), occ: occP, fps, W: A.W, H: A.H, date: A.info?.date || today(), title: A.info?.title || '', note: L.memo || '', past }); } catch (e) { console.error(e); errs.push('레슨 분석: ' + e.message); } R.who = L; if (R.lesson?.cmp) try { const c = await CMP.save(R, stuName(), A.info?.date || today()); if (c) { R.cmp = c.swings.map((w) => w.n); $('#ps').textContent = '스윙 비교에 쓸 장면을 남기고 있습니다.'; await CMP.shoot(c, { src, S: A.S }, cam.log); } } catch (e) { console.error(e); } }
  R.took = (performance.now() - t0) / 1000; R.rate = R.took / T; R.errs = errs; R.hidden = hidden; LS.set('rate2', R.rate); LS.set('rate_' + A.mode + '_' + A.qual, R.rate); quit(); A.R = R;
  prep(); $('#ps').textContent = '결과 이미지에 넣을 장면을 고르고 있습니다.'; await shoot(R); await keep(record(R)); result();
}
/** 화면 점수판 읽기: 랠리마다 점수판이 보일 만한 순간을 꺼내 읽는다. 점수판이 없는 영상이면 몇 장면만 보고 그만둔다 */
async function readBoards(job) { const t0 = performance.now();
  const T = (await think({ ...job, job: 'board_times' })).filter((t) => A.segs.some(([a, b]) => t >= a - 6 && t <= b + 5) && t < A.src.dur - 0.05); if (!T.length) return null; $('#ps').textContent = '화면 점수판을 찾고 있습니다.'; await board({ names: job.names });
  const k = Math.min(1, 1920 / A.src.w), c = document.createElement('canvas'), w = c.width = Math.round(A.src.w * k), h = c.height = Math.round(A.src.h * k), x = c.getContext('2d', { willReadFrequently: true });
  for (const [i, t] of T.entries()) { let g = 0; for await (const fr of A.src.frames(t, t + 0.25, 60)) { fr.draw(x, 0, 0, A.src.w, A.src.h, w, h); g = 1; break; } if (!g) continue; const r = await board({ t, px: new Uint8Array(x.getImageData(0, 0, w, h).data.buffer), w, h }); $('#ps').textContent = r.found ? `점수판을 읽고 있습니다. ${i + 1}/${T.length}` : '화면 점수판을 찾고 있습니다.'; if (r.stop) break; await pause(); }
  const r = await board({ end: 1 }); r.took = (performance.now() - t0) / 1000; return r;
}
/** 점수를 직접 고치면 그 점수에 맞춰 앞뒤 랠리의 점수와 득점자, 해설을 다시 계산한다 */
function fixScore(n) {
  const R = A.R, v = R.out.tl.score?.rallies?.[n]?.after || [0, 0, 0, 0], nm = R.names; if (!A.mjob) return toast('영상을 다시 분석한 직후에만 고칠 수 있습니다.');
  sheet(`<h2>${n}번 랠리가 끝난 뒤 점수</h2><div class="names">${[['L', 0], ['R', 1]].map(([h, i]) => `<div><b>${esc(nm[h])}</b><label><span>게임</span><input id="x${i}" type="number" inputmode="numeric" min="0" max="4" value="${v[i]}"></label><label><span>점수</span><input id="x${i + 2}" type="number" inputmode="numeric" min="0" max="40" value="${v[i + 2]}"></label></div>`).join('')}</div><button class="big" id="ok">이 점수로 다시 계산</button><button id="no" class="wide">취소</button>`, (c) => {
    c.querySelector('#no').onclick = closeSheet; c.querySelector('#ok').onclick = async (e) => { const q = [0, 1, 2, 3].map((i) => Math.max(0, parseInt($('#x' + i).value) || 0)); e.target.disabled = true; e.target.textContent = '계산하는 중입니다.'; A.mjob.fixes = { ...A.mjob.fixes, [n]: q };
      try { const b = R.out.board, o = await think({ ...A.mjob, no_coach: 1 }), g = o.tl.score?.rallies?.[n]?.after; if (!g || q.some((x, i) => x !== g[i])) { delete A.mjob.fixes[n]; closeSheet(); return toast('넣은 점수가 앞뒤 랠리나 점수판과 이어지지 않아 그대로 두었습니다. 게임과 점수 칸을 확인해 주세요.'); } o.coach = R.out.coach; R.out = o; R.out.board = b; closeSheet(); await keep(record(R)); body(); talk.load(R); toast('점수를 고쳤습니다.'); } catch (x) { closeSheet(); toast('고치지 못했습니다: ' + x.message); } };
  });
}
function scoreHtml(R) {
  const o = R.out, S = o?.tl?.score, rl = o?.tl?.rallies || []; if (!rl.length) return ''; const src = { board: '점수판', fix: '직접 입력', rally: '랠리 결과', voice: '음성' }, nm = (r, h) => (r.names || R.names)[h], bt = (n, t) => R.old || !A.mjob ? '' : `<button data-fix="${n}">${t}</button>`;
  const top = !S ? '<p class="hint">화면에 점수판이 없어 점수를 알 수 없습니다. 아는 점수를 하나 이상 넣으면 앞뒤 랠리 점수를 맞춰 계산합니다.</p>' : o.board ? `<p class="hint">화면 점수판을 ${o.board.samples}번 보고 ${o.board.found}번 읽어 맞췄습니다. 어림한 줄은 확인해 보고 다르면 고치세요.</p>` : '<p class="hint">직접 넣은 점수와 랠리 결과로 계산했습니다.</p>', f = S?.summary?.final;
  return `<h2>점수</h2>${f ? `<div class="kp"><div><b>${f[2]} : ${f[3]}</b><span>${esc(R.names.L)} : ${esc(R.names.R)}</span></div><div><b>${f[0]} : ${f[1]}</b><span>게임</span></div></div>` : ''}${top}<div class="sc">${rl.map((r) => { const v = S?.rallies?.[r.n], w = o.outcome?.[r.n]?.[0]; return `<div><b>${r.n}번</b><span>${v ? `${v.after[0]}:${v.after[1]} 게임, <b>${v.after[2]}:${v.after[3]}</b>` : ''}${w ? ` ${esc(nm(r, w))} 득점` : ''}<small>${v ? (v.conf < 0.6 ? '어림, 확인 필요' : src[v.src] || '') : ''}</small></span>${bt(r.n, v ? '고치기' : '점수 넣기')}</div>`; }).join('')}</div>`;
}
/** 파이썬 분석 결과를 결과 화면이 쓰는 꼴로 */
function sumOf(res, out, RF, cal, { fps, dur, n, scale }) {
  const tl = out.tl, strokes = tl.strokes.map((s) => ({ ...s, t: s.t })), rallies = tl.rallies.map((r) => ({ n: r.n, start: r.start, end: r.end, hits: r.strokes, seen: strokes.filter((s) => s.rally === r.n).length, max: r.max_kmh || null })), wins = rallies.map((r) => [r.start - 1, r.end + 1]);
  const tm = [...new Set(Object.values(RF).flatMap((s) => s.map((q) => q.t)))].sort((a, b) => a - b), by = new Map(tm.map((t) => [t, []])); for (const h in RF) for (const q of RF[h]) by.get(q.t).push({ side: h, k: q.k }); const pl = E.locatePlayers(tm.map((t) => ({ t, people: by.get(t) })), cal), players = {};
  for (const h of 'LR') { const q = strokes.filter((s) => s.h === h), v = q.filter((s) => !s.serve && s.kmh != null).map((s) => s.kmh); players[h] = { ...E.playerStats(pl[h], wins, h, dur, n), strokes: q.length, serves: q.filter((s) => s.serve).length, speed: v.length >= 3 ? { n: v.length, med: E.median(v), max: Math.max(...v) } : null, land: q.map((s) => [s.x, s.y]) }; }
  const hm = rallies.map((r) => r.hits); return { fps, dur, scale, tracks: res.tracks.map((t) => t.pts), est: res.est, bounces: res.bounces.filter((b) => b.x > -0.12 && b.x < E.TL + 0.12 && b.y > -0.12 && b.y < E.TW + 0.12).map((b) => ({ t: b.t, x: b.x, y: b.y, u: b.uv[0], v: b.uv[1], h: b.dir > 0 ? 'L' : 'R', est: b.est })), strokes, rallies, players, series: pl, hitsMean: hm.length ? hm.reduce((a, b) => a + b, 0) / hm.length : 0, hitsMax: Math.max(0, ...hm), cuts: [] };
}
async function pastLessons(name) { if (!name) return []; try { return (await store('readonly', (s) => s.getAll())).filter((r) => r.who?.name === name && r.lesson?.result?.strokes?.length).sort((a, b) => a.id - b.id).slice(-8).map((r) => ({ id: r.id, date: (r.at || '').slice(0, 10), title: r.video, strokes: r.lesson.result.strokes })); } catch { return []; } }
function prep() { // 재생 화면에 겹쳐 그릴 자료. 점선(virt)은 보이지 않아 역학으로 계산한 공
  const s = A.R.sum; if (!s) return; s.tr = s.tracks.map((t) => t.map(([f, x, y]) => [f / s.fps, x, y])); const E0 = (s.est || []).slice().sort((a, b) => a.f - b.f); let g = null; for (const e of E0) { const t = e.f / s.fps; if (!g || t - g[g.length - 1][0] > 1.6 / s.fps) { g = []; g.virt = true; s.tr.push(g); } g.push([t, e.x, e.y]); }
}

/* ---------- 5. 결과 ---------- */
const OV = LS.get('ov', { ball: 1, pose: 1, land: 1, only: 0 }), SEC = LS.get('sec2', {}); // SEC: '전체'에서 끈 항목만 0으로 적는다
let tab = 'sum';
const sides = (R = A.R) => R.stu ? [R.stu] : ['L', 'R']; // 레슨은 레슨생 한 명만
const rv = $('#rv'), ro = $('#ro'), rx = ro.getContext('2d');
const CL = { L: '#ffb02e', R: '#6fe0ff' }, colr = (h, R = A.R) => R.stu ? (h === R.stu ? CL.L : '#dfe9ff') : CL[h];
function result(at) { $('#rprev').textContent = A.R.sum ? A.R.stu ? '이전 타구' : '이전 랠리' : '3초 전'; $('#rnext').textContent = A.R.sum ? A.R.stu ? '다음 타구' : '다음 랠리' : '3초 후';
  show('res'); const R = A.R, old = R.old; $('#rstage').hidden = $('#rplay').hidden = !!old; $('#toMake').hidden = !!old || !(R.out || R.lesson)?.story; A.ri = -1;
  const ov = R.person ? [['pose', '자세']] : [['ball', '공 궤적'], ['land', '바운드'], ['pose', '자세'], ['only', R.stu ? '치는 장면만' : '랠리만 재생']];
  $('#show').innerHTML = (old ? '' : ov.map(([k, n]) => `<button data-o="${k}" class="${OV[k] ? 'on' : ''}" aria-pressed="${!!OV[k]}">${n}</button>`).join('')); $('#show').hidden = old;
  const P = parts(R); tab = P.some((p) => p.k === at) ? at : P[0]?.k || 'all';
  $('#out').innerHTML = `<div class="tabs" role="tablist" aria-label="보고 싶은 항목">${[...P, { k: 'all', n: '전체' }].map((p) => `<button role="tab" id="tb-${p.k}" data-tab="${p.k}" aria-controls="body">${p.n}</button>`).join('')}</div><div id="body" role="tabpanel"></div>`;
  $('#rstage').classList.toggle('wide-v', R.W >= R.H); railOpen();
  body(); UI?.count($$('#body .kp b')); talkOpen(); const m = R.ms || {};
  $('#acc').innerHTML = `분석한 길이 ${mmss(R.segs.reduce((s, [a, b]) => s + b - a, 0))}, 걸린 시간 ${mmss(R.took)}. 영상 ${esc(R.dim)}, 초당 ${Math.round(R.vfps)}프레임. 관절 계산 ${esc(R.pose)}${R.hz ? `, 1초에 ${R.hz}번` : ''}, 읽기 ${R.read === 'codecs' ? '빠른 방식' : '느린 방식'}.<br>속도와 거리는 카메라 한 대로 어림한 값입니다. 점선으로 그린 공은 보이지 않은 순간을 앞뒤 속도와 높이로 계산한 자리입니다.`;
  if (!old) { rv.currentTime = Math.max(0, R.sum?.rallies[0] ? R.sum.rallies[0].start - 1 : R.segs[0][0] + 0.2); requestAnimationFrame(overlay); }
}
$('#show').onclick = (e) => { const k = e.target.dataset.o; if (!k) return; OV[k] = OV[k] ? 0 : 1; LS.set('ov', OV); e.target.classList.toggle('on', !!OV[k]); e.target.setAttribute('aria-pressed', !!OV[k]); overlay(); };
$('#out').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.fix) return fixScore(+b.dataset.fix); if (b.dataset.tab) return tabGo(b.dataset.tab); if (b.dataset.cmp) return cmpOpen({ b: b.dataset.cmp === '1' ? undefined : b.dataset.cmp, person: A.R.who?.name || '레슨생' }); if (b.dataset.s) { SEC[b.dataset.s] = SEC[b.dataset.s] === 0 ? 1 : 0; LS.set('sec2', SEC); body(); } if (b.dataset.r) goRally(+b.dataset.r); if (b.dataset.t && !A.R.old) { talk.jump(+b.dataset.t); if (TK.on) talk.unlock(); rv.currentTime = Math.max(0, +b.dataset.t - 0.8); rv.play(); seeVideo(); } };
$('#out').onkeydown = (e) => { const t = e.target.closest('[role=tab]'), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!t || !d) return; e.preventDefault(); const l = $$('#out [role=tab]'), n = l[(l.indexOf(t) + d + l.length) % l.length]; tabGo(n.dataset.tab); n.focus({ preventScroll: true }); };
function goRally(i) { const r = A.R.sum?.rallies; if (!r?.length || A.R.old) return; talk.stop(); if (TK.on) talk.unlock(); A.ri = Math.max(0, Math.min(r.length - 1, i)); rv.currentTime = Math.max(0, r[A.ri].start - 1); rv.play().catch(() => {}); $$('.ral button').forEach((b) => b.classList.toggle('on', +b.dataset.r === A.ri)); railAt(A.ri); seeVideo(); }
/** 영상이 위에 붙어 있는 화면이면 그대로 두고, 아니면 영상이 보이게 올린다 */
const seeVideo = () => { const r = $('#rstage').getBoundingClientRect(), hh = $('header').offsetHeight; if (turned || root.classList.contains('wide-on') || r.top >= hh - 2) return; toTop(true); };
const reduceTabs = () => $$('#out [role=tab]').forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
/** 갈래 바꾸기: 고른 칸이 옆으로 미끄러지고 내용은 그 방향에서 들어온다 */
function tabGo(k) { const l = $$('#out [role=tab]').map((b) => b.dataset.tab), d = Math.sign(l.indexOf(k) - l.indexOf(tab)); if (!d) return; tab = k; body(); UI?.swap($('#body'), d);
  const b = $('#tb-' + k), t = b.parentNode; t.scrollTo({ left: b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2, behavior: UI?.still() ? 'auto' : 'smooth' });
  const top = $('#out').getBoundingClientRect().top - t.getBoundingClientRect().top; if (top < -1 && !turned) scrollBy({ top, behavior: 'instant' }); }
/* 랠리 막대: 한 칸이 랠리 하나, 높이는 타수, 색은 득점한 선수. 끄는 동안은 미리 보기만 하고 놓을 때 재생한다 */
let railK = -1, railHold = 0; // 자판으로 고르는 동안은 재생 위치를 따라가지 않는다
function railOpen() { const R = A.R, r = R.sum?.rallies || [], el = $('#rail'); el.hidden = !!R.old || r.length < 2; if (el.hidden) return; const mx = Math.max(1, ...r.map((x) => x.hits)); railK = -1;
  $('#railB').innerHTML = r.map((x) => { const w = !R.stu && R.out?.outcome?.[x.n]?.[0]; return `<b class="${w || ''}" style="--h:${(18 + 82 * x.hits / mx).toFixed(0)}%"></b>`; }).join(''); el.classList.toggle('many', r.length > 40); el.setAttribute('aria-valuemax', r.length); el.setAttribute('aria-label', R.stu ? '연속 타구 고르기' : '랠리 고르기'); railAt(0); }
function railAt(i, live) { const R = A.R, r = R.sum?.rallies || [], x = r[i]; if (!x || $('#rail').hidden || (i === railK && !live)) return; railK = i; $$('#railB b').forEach((b, k) => b.classList.toggle('on', k === i)); const w = !R.stu && R.out?.outcome?.[x.n]?.[0], t = `${x.n}번 ${R.stu ? '연속 타구' : '랠리'}`; $('#railT').innerHTML = `<b>${t}</b><span>${x.hits}타</span><span>${mmss(x.start)}</span>${w ? `<span class="cl ${w}">${esc((x.names || R.names)[w])} 득점</span>` : ''}`; const el = $('#rail'); el.setAttribute('aria-valuenow', i + 1); el.setAttribute('aria-valuetext', `${t}, ${x.hits}타`); $('#railC').style.transform = `translateX(${(i + 0.5) / r.length * $('#railB').clientWidth}px)`; }
{ const el = $('#rail'); let on = false, from = 0; const at = (e) => { const n = A.R.sum.rallies.length; return Math.max(0, Math.min(n - 1, Math.floor(local($('#railB'), e)[0] * n))); };
  el.onpointerdown = (e) => { on = true; from = railK; el.setPointerCapture(e.pointerId); el.classList.add('drag'); railAt(at(e), 1); }; el.onpointermove = (e) => { if (on) railAt(at(e)); };
  el.onpointerup = () => { if (!on) return; on = false; el.classList.remove('drag'); goRally(railK); }; el.onpointercancel = () => { on = false; el.classList.remove('drag'); railAt(from); };
  el.onkeydown = (e) => { const n = A.R.sum?.rallies.length || 0, k = { ArrowRight: railK + 1, ArrowUp: railK + 1, ArrowLeft: railK - 1, ArrowDown: railK - 1, Home: 0, End: n - 1 }[e.key]; if (k != null) { e.preventDefault(); railHold = performance.now() + 2500; railAt(Math.max(0, Math.min(n - 1, k))); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); railHold = 0; goRally(railK); } };
  addEventListener('resize', () => { if (step === 'res') railAt(railK, 1); }); }
const curR = () => { const r = A.R.sum?.rallies || [], t = rv.currentTime; let k = -1; r.forEach((x, i) => { if (x.start - 1.2 <= t) k = i; }); return k; };
$('#rprev').onclick = () => A.R.sum ? goRally(curR() - 1) : (rv.currentTime -= 3); $('#rnext').onclick = () => A.R.sum ? goRally(curR() + 1) : (rv.currentTime += 3);
$('#rpp').onclick = () => { if (talk.busy) { talk.stop(); rv.pause(); return; } if (TK.on) talk.unlock(); rv.paused ? rv.play() : rv.pause(); };
const pp = () => { $('#rpp').textContent = !rv.paused || talk.busy ? '멈춤' : '재생'; };
rv.onplay = () => { pp(); tick(); }; rv.onpause = () => { if (!talk.held && !rv.ended && talk.busy) talk.stop(); pp(); overlay(); }; rv.onseeked = () => { talk.seek(rv.currentTime); overlay(); }; rv.onended = () => talk.ended();
/* 해설 듣기 */
const TK = { on: 0, match: 1, lesson: 0, voice: 'M1', lang: 'ko', cap: 1, top: 0, ...LS.get('talk', {}) }, tkKey = () => A.R?.lesson && !A.R.out ? 'lesson' : 'match', tkOpt = { get on() { return TK.on && !A.R?.old; }, get full() { return !!TK[tkKey()]; }, get voice() { return TK.voice; }, get pose() { return !!OV.pose; }, get en() { return TK.lang === 'en' && !!A.R?.out?.en; } };
talk = Talk(rv, {
  cap(t, n) { const c = $('#cap'), old = A.R?.old; c.hidden = !t || (!TK.cap && !old); c.firstChild.textContent = n || ''; c.lastChild.textContent = t || ''; c.classList.toggle('top', !!TK.top && !old); const to = old ? $('#talk') : $('#rstage'); if (c.parentNode !== to) to.append(c); },
  state(m) { $('#tkMsg').textContent = m || (talk?.bad && TK.voice !== 'sys' ? `자연스러운 음성을 준비하지 못해 휴대폰 기본 음성으로 읽습니다. ${talk.bad}` : talk?.note || ''); }, sync() { pp(); motion(); $('#tkSum').textContent = talk?.dbg.cur?.summary ? '정리 그만 듣기' : '전체 정리 듣기'; },
}, tkOpt);
for (const ev of ['touchend', 'click', 'keydown']) document.addEventListener(ev, () => { if (step === 'res' && TK.on && talk) talk.unlock(); }, { capture: true, passive: true }); // 아이폰은 손으로 누른 순간에만 소리가 켜진다: 결과 화면에서는 어디를 눌러도 소리를 켜 둔다
let mo = 0; function motion() { if (mo) return; const f = () => { mo = 0; if (step !== 'res' || !talk.busy) { overlay(); return; } if (rv.paused) overlay(); mo = requestAnimationFrame(f); }; mo = requestAnimationFrame(f); } // 멈춘 동안에도 말풍선이 움직이게
function tkDraw() { $('#tkLang').parentNode.hidden = !A.R.out?.en; $('#tkLang').value = TK.lang; const les = tkKey() === 'lesson'; $('#tkOn').hidden = !!A.R.old || !talk.count; $('#tkOn').classList.toggle('on', !!TK.on); $('#tkOn').setAttribute('aria-pressed', !!TK.on); $('#tkOn').textContent = TK.on ? '해설 듣기 끄기' : '해설 듣기'; $('#tkOpt').hidden = !TK.on || !!A.R.old || !talk.count; $$('#tkFull button').forEach((b) => { b.classList.toggle('on', +b.dataset.v === +!!TK[tkKey()]); b.textContent = les ? (+b.dataset.v ? '모든 스윙에서 멈춤' : '중요한 스윙만 멈춤') : +b.dataset.v ? (A.R.out?.coach ? '다시 보기·자세 코치까지' : '느린 다시 보기까지') : '간단히'; }); $('#tkVoice').value = TK.voice; $('#tkCap').checked = !!TK.cap; if (!TK.on && TK.voice !== 'sys' && !TK.got) talkHint(); }
const talkHint = () => { $('#tkMsg').textContent = '무료 음성입니다. 처음 한 번 음성 파일 약 145MB를 받으니 와이파이에서 켜 주세요.'; };
function talkOpen() { $('#side').m = null; $('#side').hidden = true; talk.load(A.R); const st = (A.R.out || A.R.lesson)?.story; $('#talk').hidden = !talk.count && !st; $('#tkSum').hidden = !st; $('#tkMsg').textContent = ''; tkDraw(); }
const tkSave = (k, v) => { TK[k] = v; LS.set('talk', TK); };
$('#tkOn').onclick = () => { tkSave('on', TK.on ? 0 : 1); if (TK.on) { tkSave('got', 1); talk.retry(); talk.unlock(); talk.load(A.R); $('#tkMsg').textContent = ''; rv.play().catch(() => {}); toTop(true); } else { talk.close(); talk.load(A.R); $('#tkMsg').textContent = ''; overlay(); } tkDraw(); pp(); };
$('#tkFull').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tkSave(tkKey(), +b.dataset.v); const p = !rv.paused || talk.held; talk.unlock(); talk.load(A.R); if (p) rv.play().catch(() => {}); tkDraw(); };
$('#tkVoice').onchange = (e) => { tkSave('voice', e.target.value); talk.retry(); talk.unlock(); talk.load(A.R); talk.pump(); $('#tkMsg').textContent = ''; };
$('#tkLang').onchange = (e) => { tkSave('lang', e.target.value); talk.unlock(); talk.load(A.R); };
$('#tkCap').onchange = (e) => { tkSave('cap', e.target.checked ? 1 : 0); if (!TK.cap) $('#cap').hidden = true; };
$('#cap').onclick = () => { if (A.R.old) return; tkSave('top', TK.top ? 0 : 1); $('#cap').classList.toggle('top', !!TK.top); };
$('#tkSum').onclick = () => { if (talk.busy && talk.dbg.cur.summary) return talk.stop(); tkSave('got', 1); talk.retry(); talk.summary(); };
function tick() {
  if (rv.paused || step !== 'res') return; const s = A.R.sum; const tk = talk.tick(rv.currentTime); if (tk === true) return;
  if (OV.only && !tk && s?.rallies.length) { const t = rv.currentTime, r = s.rallies; if (!r.some((x) => t >= x.start - 1.3 && t <= x.end + 1)) { if (talk.busy) return talk.hold(); const n = r.find((x) => x.start - 1 > t); if (n) rv.currentTime = n.start - 1; else rv.pause(); } }
  if (rv.requestVideoFrameCallback) rv.requestVideoFrameCallback((_, m) => { overlay(m.mediaTime); tick(); }); else requestAnimationFrame(() => { overlay(); tick(); });
}
function between(a, t) { // 앞뒤 관절 사이를 이어 화면과 어긋나지 않게 그린다
  let i = 0, j = a.length; while (i < j) { const m = (i + j) >> 1; if (a[m].t < t) i = m + 1; else j = m; } const p = a[i - 1], q = a[i];
  if (p && q && q.t - p.t < 0.26) { const u = (t - p.t) / (q.t - p.t); return p.k.map((v, n) => { const w = q.k[n]; return [v[0] + (w[0] - v[0]) * u, v[1] + (w[1] - v[1]) * u, Math.min(v[2], w[2])]; }); }
  const m = [p, q].filter((v) => v && Math.abs(v.t - t) < 0.07)[0]; return m?.k;
}
function overlay(t = rv.currentTime) {
  const R = A.R; if (step !== 'res' || !R || R.old) return; if (!rv.paused && !$('#rail').classList.contains('drag') && performance.now() > railHold) railAt(Math.max(0, curR())); const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(rv.clientWidth * dpr), h = Math.round(rv.clientHeight * dpr); if (ro.width !== w || ro.height !== h) { ro.width = w; ro.height = h; } rx.setTransform(1, 0, 0, 1, 0, 0); rx.clearRect(0, 0, w, h);
  const k = Math.min(w / R.W, h / R.H), X = (w - R.W * k) / 2, Y = (h - R.H * k) / 2, q = TK.on ? talk.view : null, C = TK.on && OV.pose ? coachOf(R, q?.rep?.id) : null; let z = 1, dx = 0, dy = 0;
  if (q?.rep?.win) { const b = q.rep.box ||= focusOf(R, q.rep.win, q.rep.a, q.rep.b), u = Math.min(1, Math.max(0, (t - q.rep.a) / (0.45 * (q.rep.b - q.rep.a)))), e = u * u * (3 - 2 * u); z = 1 + (b.z - 1) * e; dx = Math.max(w - w * z, Math.min(0, w / 2 - (b.x * k + X) * z)) * (z > 1 ? 1 : 0); dy = Math.max(h - h * z, Math.min(0, h / 2 - (b.y * k + Y) * z)) * (z > 1 ? 1 : 0); }
  rv.style.transform = z > 1 ? `translate(${dx / dpr}px,${dy / dpr}px) scale(${z})` : ''; const kk = k * z, ox = X * z + dx, oy = Y * z + dy;
  if (q?.dark && !C) { rx.fillStyle = 'rgba(0,0,0,.38)'; rx.fillRect(0, 0, w, h); } rx.setTransform(kk, 0, 0, kk, ox, oy); paintAt(rx, R, t, dpr / kk, C ? { ...OV, pose: 0 } : OV); rx.setTransform(1, 0, 0, 1, 0, 0);
  const S = R.H * k / 1080, small = R.H * k / dpr < 330, V = { at: ([a, b]) => [a * kk + ox, b * kk + oy], X, Y, W: R.W * k, H: R.H * k, S, small, ts: Math.max(1.2, (small ? 0.44 : 0.42) * dpr / S), bare: !!R.out }, side = $('#side');
  if (C) { C.draw(rx, V, t, q || {}); const m = q?.mode === 'pause' && C.strokeAt(rv.currentTime) || C.strokeAt(t); if (m && (m.chain || m.upper_rot != null)) side.m = m; if (side.m && small && !root.classList.contains('wide-on')) { const W = Math.round(side.parentNode.clientWidth * dpr), z = W / 2 / 330, H = Math.round(232 * z); side.hidden = false; if (side.width !== W || side.height !== H) { side.width = W; side.height = H; } const y = side.getContext('2d'); y.clearRect(0, 0, W, H); C.panels(y, 0, 0, W / 2 - 6 * z, z, side.m, t, true); } else side.hidden = true; } else side.hidden = true;
  if (q && R.out) { const cap = $('#cap'), low = !cap.hidden ? (cap.offsetHeight + 16) * dpr : 14 * dpr; if (q.rep && q.mode !== 'pause') replayBadge(rx, { ...V, ts: V.ts * 0.9, pill: (TK.top ? 14 * dpr : low) + 62 * S * V.ts }, q.rep.sp, q.rep.who, CL[q.rep.win] || CL.L, TK.lang === 'en', !!q.rep.id); if (q.kw) keywords(rx, { ...V, ky: TK.top && !cap.hidden ? low : undefined }, q.kw.ws, q.kw.e); }
}
const coachOf = (R, id) => { if (R.old) return null;
  if (R.out) { const L = id && R.out.coach?.[id]; if (!L?.result?.strokes?.length || !R.sum?.raw) return null; if (!R._cm || R._cm.o !== R.out.coach) Object.defineProperty(R, '_cm', { value: { o: R.out.coach }, configurable: true, enumerable: false }); return R._cm[id] ||= Coach(seriesOf(R, id), L, L.name || '', between); } // 시합: 그 선수의 관절만 모아 레슨처럼 그린다
  if (!R.lesson?.result?.strokes?.length) return null; if (R._c === undefined || R._c.L !== R.lesson) { const raw = Object.values(R.sum ? R.sum.raw : { P: R.person.series })[0]; Object.defineProperty(R, '_c', { value: Object.assign(Coach(raw, R.lesson, R.who?.name || '', between), { L: R.lesson }), configurable: true, enumerable: false }); } return R._c; };
/** 다시 보기에서 크게 보여 줄 자리: 득점 선수의 가운데 */
function focusOf(R, h, a, b) { const xs = [], ys = [], hs = []; for (let t = a; t <= b; t += 0.1) { const q = boxesAt(R, t)[h]; if (q) { xs.push(q.x + q.w / 2); ys.push(q.y + q.h / 2); hs.push(q.h); } } if (hs.length < 3) return { x: R.W / 2, y: R.H / 2, z: 1.15 }; const m = (v) => v.sort((p, q) => p - q)[v.length >> 1]; return { x: m(xs) * 0.8 + R.W / 2 * 0.2, y: m(ys), z: Math.max(1.15, Math.min(1.7, 0.72 * R.H / m(hs))) }; }
/** 어느 순간의 관절·공·바운드를 그린다. x는 원본 화면 좌표로 맞춰져 있어야 한다(결과 화면·썸네일·영상이 함께 쓴다) */
function paintAt(rx, R, t, u, OV) { const TR = OV.trail || 0.4;
  const s = R.sum; if (OV.pose) { const raw = s ? s.raw : { P: R.person.series }; for (const g in raw) { const k = between(raw[g], t); if (k) bones(rx, k, s ? colr(g, R) : CL.L, 2.6 * u, true); } }
  if (!s) return; const MI = camAt(R.cam, t), V = (x, y) => toView(MI, x, y);
  if (OV.land) for (const c of s.bounces) { const d = t - c.t; if (d >= 0 && d < 1.2) { rx.globalAlpha = 1 - d / 1.2; rx.beginPath(); rx.setLineDash(c.est ? [3 * u, 3 * u] : []); rx.ellipse(...V(c.u, c.v), 11 * u, 5.5 * u, 0, 0, 7); rx.lineWidth = 2.5 * u; rx.strokeStyle = colr(c.h, R); rx.stroke(); } } rx.globalAlpha = 1; rx.setLineDash([]);
  if (OV.ball) for (const g of s.tr) { if (g[0][0] > t || g[g.length - 1][0] < t - TR) continue; const p = g.filter((q) => q[0] <= t + 0.005 && q[0] > t - TR).map((q) => [q[0], ...V(q[1], q[2])]); for (let i = 1; i < p.length; i++) { rx.globalAlpha = 0.25 + 0.75 * i / p.length; rx.beginPath(); rx.moveTo(p[i - 1][1], p[i - 1][2]); rx.lineTo(p[i][1], p[i][2]); rx.lineWidth = 3 * u; rx.lineCap = 'round'; rx.strokeStyle = OV.data ? '#ffb02e' : '#fff'; if (g.virt) { rx.setLineDash([2 * u, 6 * u]); rx.lineWidth = 2 * u; } rx.stroke(); rx.setLineDash([]); } rx.globalAlpha = 1; const e = p[p.length - 1]; if (OV.data && e && t - e[0] < 0.06) { rx.beginPath(); rx.arc(e[1], e[2], 5 * u, 0, 7); rx.fillStyle = '#fff'; rx.fill(); } }
  if (OV.speed) for (const q of s.strokes) { const d = t - (q.th ?? q.t); if (!q.kmh || q.est || d < 0 || d > 0.9) continue; const b = s.bounces.find((c) => c.h === q.h && Math.abs(c.t - q.t) < 0.05); if (!b) continue; const v = V(b.u, b.v); rx.globalAlpha = Math.min(1, (0.9 - d) * 4); rx.font = `800 ${17 * u}px sans-serif`; rx.textAlign = 'center'; rx.lineWidth = 4 * u; rx.strokeStyle = 'rgba(3,10,30,.85)'; const m = `${Math.round(q.kmh)}km/h`; rx.strokeText(m, v[0], v[1] - 20 * u); rx.fillStyle = colr(q.h, R); rx.fillText(m, v[0], v[1] - 20 * u); rx.globalAlpha = 1; }
}
const tableSvg = (inner, x0 = -0.15, x1 = 2.89, y0 = -0.2, y1 = 1.72) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" role="img"><rect x="0" y="0" width="2.74" height="1.525" fill="#1c57b8" stroke="#fff" stroke-width=".022"/><path d="M0 .7625H2.74" stroke="#fff" stroke-width=".008" opacity=".7"/><path d="M1.37 -.1V1.625" stroke="#fff" stroke-width=".022"/>${inner}</svg>`;
const landSvg = (s) => tableSvg(s.strokes.map((q) => `<circle cx="${q.x.toFixed(3)}" cy="${(1.525 - q.y).toFixed(3)}" r=".034" fill="${colr(q.h)}" fill-opacity=".85" stroke="#071d49" stroke-width=".008"/>`).join(''));
const moveSvg = (s) => tableSvg(sides().map((h) => s.series[h].map((p) => `<circle cx="${p.x.toFixed(2)}" cy="${(1.525 - p.y).toFixed(2)}" r=".05" fill="${colr(h)}" fill-opacity=".16"/>`).join('')).join(''), -2.6, 5.34, -1.1, 2.62);
const nm = (h) => `<span class="cl ${A.R.stu ? 'L' : h}">${esc(A.R.names[h])}</span>`;
function tbl(rows) { return `<table><thead><tr><th></th>${sides().map((h) => `<th>${nm(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([n, a, b]) => `<tr><td>${n}</td>${sides().map((h) => `<td>${h === 'L' ? a : b}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
const two = (v) => [v, v];
/** 두 선수를 가운데에서 마주 보는 막대로 견준다. 큰 쪽 막대가 꽉 찬다. 레슨(한 명)은 표 그대로 */
function duel(rows) { if (A.R.stu) return tbl(rows); const v = (x) => Number.parseFloat(x) || 0; return `<div class="duel"><p>${nm('L')}${nm('R')}</p>${rows.map(([n, a, b]) => { const m = Math.max(v(a), v(b)) || 1; return `<div><b>${a}</b><span>${n}</span><b>${b}</b><i style="--v:${(v(a) / m).toFixed(3)}"></i><i style="--v:${(v(b) / m).toFixed(3)}"></i></div>`; }).join('')}</div>`; }
function says(R) {
  const s = R.sum, o = [], P = s.players, N = R.names, les = R.mode === 'lesson'; if (!s.rallies.length) return ['공이 탁구대에 튄 장면을 찾지 못했습니다. 탁구대 모서리와 영상 밝기를 확인해 주세요.'];
  const m = s.rallies.reduce((a, b) => b.hits > a.hits ? b : a); o.push(`가장 긴 ${les ? '연속 타구' : '랠리'}는 ${m.n}번째로, 약 ${m.hits}번 주고받았습니다(${mmss(m.start)}).`);
  if (!R.stu && P.L.ok && P.R.ok && P.L.lateral + P.R.lateral > 4) { const a = P.L.lateral, b = P.R.lateral, h = a > b ? 'L' : 'R', d = Math.max(a, b) / Math.max(0.1, Math.min(a, b)); o.push(d > 1.25 ? `${N[h]} 쪽이 좌우로 ${d.toFixed(1)}배 더 많이 움직였습니다.` : '두 선수의 좌우 이동 거리는 비슷합니다.'); }
  for (const h of sides(R)) { const q = s.strokes.filter((x) => x.h === h && !x.serve); if (q.length < 8) continue; const y = q.map((x) => h === 'L' ? x.y : 1.525 - x.y), l = y.filter((v) => v > 1.0166).length / q.length, r = y.filter((v) => v < 0.5084).length / q.length, c = 1 - l - r, z = [[l, '왼쪽'], [c, '가운데'], [r, '오른쪽']].sort((a, b) => b[0] - a[0])[0]; if (z[0] > 0.5) o.push(`${N[h]}의 공은 치는 사람 기준 ${z[1]} 코스로 ${Math.round(z[0] * 100)}% 들어갔습니다.`); }
  return o;
}
/** 결과를 갈래로 나눈다. 갈래마다 { k, n, h }이고 내용이 없는 갈래는 빠진다 */
function parts(R) {
  const s = R.sum, les = R.mode === 'lesson', D = deep(R), out = [], add = (k, n, ...h) => { const x = h.filter(Boolean).join(''); if (x) out.push({ k, n, h: x }); };
  if (R.person) { add('sum', '요약', personHtml(R.person)); add('coach', '코치', D.coach); add('sw', '스윙', cmpBtn(R), D.sw); add('pose', '관절', R.rel && relHtml(R)); add('doc', '상세', D.doc); return out; }
  const P = s.players, rn = les ? '연속 타구' : '랠리';
  add('sum', '요약', `<h2>요약</h2><div class="kp"><div><b>${s.rallies.length}</b><span>${rn} 수</span></div><div><b>${n1(s.hitsMean)}</b><span>평균 타수</span></div><div><b>${s.hitsMax}</b><span>가장 긴 타수</span></div></div><ul class="say">${says(R).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` + duel([...(R.stu ? [['친 공(궤적으로 확인)', ...two(Math.max(s.hits?.length || 0, P[R.stu].strokes))], ['상대에게 받은 공', ...two(P[R.stu === 'L' ? 'R' : 'L'].strokes)]] : [['친 공', P.L.strokes, P.R.strokes], ['그중 서브', P.L.serves, P.R.serves]]), ['공 속도 중간값', ...['L', 'R'].map((k) => P[k].speed ? Math.round(P[k].speed.med) + 'km/h' : '–')], ['가장 빠른 공', ...['L', 'R'].map((k) => P[k].speed ? Math.round(P[k].speed.max) + 'km/h' : '–')]]));
  add('ral', les ? '타구' : '랠리', s.rallies.length ? `<h2>${rn} 목록</h2><div class="ral">${s.rallies.map((r, i) => `<button data-r="${i}"><b>${r.n}번</b><small>${mmss(r.start)}</small><i style="width:${Math.max(6, r.hits / s.hitsMax * 100)}%"></i><b>${r.hits}타</b></button>`).join('')}</div>` : '', R.out ? scoreHtml(R) : '', D.ral);
  add('coach', '코치', D.coach);
  add('sw', '스윙', cmpBtn(R), R.swing && swingHtml(R.swing), D.sw);
  add('place', '위치', `<h2>바운드 위치</h2><div class="maps">${landSvg(s)}</div><p class="hint">${R.stu ? `주황색은 레슨생이 친 공, 흰색은 상대에게 받은 공이 떨어진 자리입니다.${P[R.stu].strokes ? '' : ' 레슨생이 친 공은 화면 밖이나 가려진 곳에 떨어져 자리를 찾지 못했습니다.'}` : '점 색은 친 선수입니다.'} 아래쪽이 카메라와 가까운 쪽입니다.</p>`, `<h2>${R.stu ? '이동' : '선수 이동'}</h2><div class="maps">${moveSvg(s)}</div>` + duel([['좌우 이동 거리', ...['L', 'R'].map((k) => P[k].ok ? n1(P[k].lateral, 0) + 'm' : '–')], ['앞뒤까지 합친 거리', ...['L', 'R'].map((k) => P[k].total != null ? n1(P[k].total, 0) + 'm' : '–')], ['움직인 좌우 폭', ...['L', 'R'].map((k) => P[k].ok ? n1(P[k].width) + 'm' : '–')], ['탁구대와의 거리', ...['L', 'R'].map((k) => P[k].back != null ? n1(P[k].back) + 'm' : '–')]]) + `<p class="hint">${sides().filter((k) => !P[k].ok || P[k].cover < 0.5 || P[k].feet < 0.4).map((k) => !P[k].ok ? `${esc(R.names[k])}: 화면에서 충분히 찾지 못했습니다.` : P[k].cover < 0.5 ? `${esc(R.names[k])}: 전체의 ${Math.round(P[k].cover * 100)}%에서만 보여 실제보다 적게 나올 수 있습니다.` : `${esc(R.names[k])}: 다리가 자주 가려져 앞뒤 위치는 어림한 값입니다.`).join(' ')}</p>`);
  add('pose', '자세', `<h2>자세</h2>` + tbl([['무릎 각도(펴면 180°)', ...['L', 'R'].map((k) => P[k].knee ? Math.round(P[k].knee) + '°' : '–')], ['상체 숙임', ...['L', 'R'].map((k) => P[k].lean ? Math.round(P[k].lean) + '°' : '–')], ['발 너비(상체 길이 대비)', ...['L', 'R'].map((k) => P[k].stance ? n1(P[k].stance) + '배' : '–')]]) + '<p class="hint">화면에 보이는 각도의 중간값입니다. 카메라 방향에 따라 달라지므로 같은 위치에서 찍은 영상끼리 견주세요.</p>', R.rel && relHtml(R));
  add('doc', '상세', D.doc);
  return out;
}
function body() {
  const P = parts(A.R), all = tab === 'all', on = (p) => SEC[p.k] !== 0, cur = P.find((p) => p.k === tab); reduceTabs(); $('#s-res').dataset.tab = tab; $('#body').setAttribute('aria-labelledby', 'tb-' + tab);
  $('#body').innerHTML = all ? `<div class="chips" id="secs">${P.map((p) => `<button data-s="${p.k}" class="${on(p) ? 'on' : ''}" aria-pressed="${on(p)}">${p.n}</button>`).join('')}</div>` + (P.filter(on).map((p) => p.h).join('') || '<p class="hint">위에서 보고 싶은 항목을 켜세요.</p>') : cur?.h || '';
}
const KND = { drive: '드라이브', smash: '스매시', block: '블록·쇼트', cut: '커트', push: '짧은 공', knuckle: '너클' };
/** PC와 같은 상세 분석: 보고서 전체, 랠리 해설, 스윙별 설명, 하이라이트·숏폼 후보 */
/** 시합 선수별 자세 코칭(레슨 결과와 같은 구성): 잘한 점, 고칠 점과 연습, 다음 목표, 공을 친 스윙별 설명 */
function coachHtml(R, play) {
  const c = R.out?.coach, ids = c ? ['L', 'R'].filter((h) => c[h]) : []; if (!ids.length) return '';
  const one = (h) => { const L = c[h], nm = esc(L.name || R.names?.[h] || ''), st = L.result?.strokes || [], rep = L.report || {}; if (L.none || !st.length) return `<h3>${nm}</h3><p class="hint">${esc(L.none || '자세 코칭을 만들지 못했습니다.')}</p>`;
    const kinds = Object.entries(rep.kinds || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${n}개`).join(', ');
    return `<h3>${nm}</h3><p>랠리 중의 스윙 ${st.length}개를 봤습니다${kinds ? ` (${esc(kinds)})` : ''}.</p>`
      + ((rep.good || []).length ? `<div class="co good"><b>잘한 점</b><ul class="say">${rep.good.slice(0, 3).map((x) => `<li>${esc(x.text)}</li>`).join('')}</ul></div>` : '')
      + (rep.fix || []).slice(0, 3).map((x) => `<div class="co fix"><b>${esc(x.text)}</b>${x.rate != null ? `<p>스윙 ${st.length}개 가운데 ${Math.max(1, Math.round(x.rate * st.length))}개에서 보였습니다.</p>` : ''}${x.drill ? `<p>연습: ${esc(x.drill)}</p>` : ''}</div>`).join('')
      + ((L.goals || []).length ? `<p><b>다음 목표</b>: ${L.goals.slice(0, 3).map((g) => esc(g.text)).join(' / ')}</p>` : '')
      + `<details class="sec"><summary>${nm} 스윙별 설명</summary><div>${st.map((m) => `<div class="line">${play(m.t)}<p><b>${m.rally != null ? `${m.rally}번 랠리${m.order ? ` ${m.order}구` : ''} · ` : ''}${esc(({ FH: '포핸드 ', BH: '백핸드 ' }[m.side] || '') + (KND[m.kind] || '스윙'))}</b><br>${esc(m.say || m.cue || '')}</p></div>`).join('')}</div></details>`; };
  return `<h2>선수별 자세 코칭</h2><p class="hint">레슨 분석과 같은 방법으로, 랠리 중에 공을 친 스윙만 골라 봤습니다. 해설 듣기를 '다시 보기·자세 코치까지'로 두면 고칠 장면에서 멈춰 말풍선으로 설명합니다. 카메라 방향과 가려짐에 따라 달라지는 어림값이니 참고용으로 보세요.</p>${ids.map(one).join('')}`;
}
const cmpBtn = (R) => R.out || !R.lesson?.result?.strokes?.length ? '' : `<button class="wide pick" data-cmp="1">${ic('layers-2')}<span>스윙 겹쳐 보기<small>다른 날 스윙이나 이 레슨의 두 스윙을 한 화면에서 비교합니다</small></span></button>`;
function deep(R) {
  const o = R.out, l = R.lesson, C = [], S = [], G = [], W = [], play = (t) => R.old ? `<b>${mmss(t, 1)}</b>` : `<button data-t="${t}">${mmss(t, 1)}</button>`, det = (n, x, op) => `<details class="sec" ${op ? 'open' : ''}><summary>${esc(n)}</summary><div>${x}</div></details>`; let h = '';
  if (o) {
    h += coachHtml(R, play); const D = docSections(o.doc); S.push(...D.map(([n, x], i) => det(n, x, i < 2)));
    if (o.lines?.length) G.push(det('랠리별 해설', o.lines.map((q) => `<div class="line">${play(q.t)}<p>${q.replay ? '<b>다시 보기</b><br>' : ''}${esc(q.text)}</p></div>`).join('')));
    if (o.best?.length) G.push(det('하이라이트 후보', o.best.map((b) => { const r = o.tl.rallies.find((x) => x.n === (b.rally ?? b.n ?? b)); return r ? `<div class="line">${play(r.start)}<p>${r.n}번 랠리, ${r.strokes}구${b.why ? ' · ' + esc(Array.isArray(b.why) ? b.why.join(', ') : b.why) : ''}</p></div>` : ''; }).join('')));
  }
  if (l?.none) h += `<h2>코치 분석</h2><p>${esc(l.none)}</p>`;
  if (l?.doc) {
    C.push(...docSections(l.doc).map(([n, x], i) => det(n, x, i < 3))); const st = l.result?.strokes || [];
    if (st.length) W.push(det('스윙별 설명', st.map((m) => `<div class="line">${play(m.t)}<p><b>${esc(({ FH: '포핸드 ', BH: '백핸드 ' }[m.side] || '') + (KND[m.kind] || '스윙'))}</b><br>${esc(m.say || m.cue || '')}</p>${R.cmp?.includes(m.n) ? `<button class="cxgo" data-cmp="tt:${R.id}:${m.n}">겹쳐 보기</button>` : ''}</div>`).join('')));
    if (l.tech?.items?.length) W.push(det('기술별 이론과 비교', l.tech.items.map((t) => `<h3>${esc(t.name)}${t.n ? ` ${t.n}번` : ''}</h3>${t.measures?.length ? docSections({ sections: [{ title: 'x', blocks: [['table', { head: ['항목', '내 값', '기준', ''], align: ['l', 'r', 'r', 'l'], rows: t.measures.map((q) => [q.label, q.value ?? '–', q.lo == null && q.hi == null ? '–' : `${q.lo ?? ''}~${q.hi ?? ''}`, { ok: '적당', low: '낮음', high: '높음' }[q.status] || '']) }]] }] })[0][1] : ''}${t.theory?.length ? `<ul class="say">${t.theory.map((x) => `<li>${esc(typeof x === 'string' ? x : x.text || x.name || '')}</li>`).join('')}</ul>` : ''}${(t.good || []).length ? `<p>잘된 점: ${t.good.map((x) => esc(x.text || x)).join(' / ')}</p>` : ''}${(t.problems || []).map((x) => `<div class="co fix"><b>${esc(x.text || x.title || x)}</b>${x.drill ? `<p>연습: ${esc(x.drill)}</p>` : ''}</div>`).join('')}`).join('')));
    if (l.shorts?.length) W.push(det('숏폼 후보', l.shorts.map((x) => `<div class="line">${play(x.start ?? x.t ?? 0)}<p><b>${esc(x.title || x.name || '')}</b><br>${esc(x.hook && x.hook !== x.title ? x.hook + ' ' : '')}${esc(x.why || '')}</p></div>`).join('')));
  }
  const T = (n, m, a) => a.length ? `<h2>${n}</h2>${m ? `<p class="hint">${m}</p>` : ''}${a.join('')}` : '', pc = 'PC 프로그램의 분석 보고서와 같은 항목입니다. 제목을 누르면 펼쳐집니다.';
  return { coach: h + T('코치 분석', pc, C), ral: T('해설과 하이라이트', '', G), sw: T('스윙 살펴보기', '', W), doc: T('상세 분석', pc, S) };
}
function swingHtml(p) {
  if (!p.ok) return '<h2>스윙</h2><p>몸이 충분히 보이지 않아 스윙을 세지 못했습니다.</p>';
  return `<h2>스윙</h2><div class="kp"><div><b>${p.swings.length}</b><span>스윙 수(추정)</span></div><div><b>${p.swingV ? n1(p.swingV) : '–'}</b><span>손 속도 m/s</span></div><div><b class="w">${p.hand || '–'}</b><span>라켓 든 손(추정)</span></div></div>${swingList(p)}<p class="hint">${A.R.who?.height ? `키 ${A.R.who.height}cm로 계산한` : '키 170cm로 어림한'} 속도입니다. 공을 치지 않은 빈 스윙도 셉니다.</p>`;
}
function relHtml(R) { // 분석 뒤 관절 검증: 얼마나 따라갔는지, 어디서 흔들렸는지
  return `<h2>관절 검증</h2>` + Object.entries(R.rel).map(([h, r]) => { const name = h === 'P' ? '분석한 사람' : R.names[h]; if (!r.n) return `<p>${esc(name)}: 따라가지 못했습니다.</p>`; const w = r.score >= 80 ? '믿고 봐도 됩니다.' : r.score >= 60 ? '큰 흐름은 믿을 수 있고, 세밀한 각도는 참고만 하세요.' : '관절이 자주 가려지거나 흔들려 자세 수치는 참고만 하세요.';
    return `<p><b>${esc(name)} ${r.score}점.</b> ${w} 영상의 ${Math.round(r.cover * 100)}%에서 따라갔고, 튄 관절 ${r.spike}개를 바로잡았습니다.</p>${partsHtml(r)}${r.bad.length && !R.old ? `<p class="hint">확인해 볼 순간 ${r.bad.length}곳${r.bad.length > 8 ? ' 가운데 8곳' : ''}</p><div class="chips">${r.bad.slice().sort((a, b) => b.n - a.n).slice(0, 8).sort((a, b) => a.t - b.t).map((b) => `<button data-t="${b.t}">${mmss(b.t, 1)} ${b.why}</button>`).join('')}</div>` : ''}`; }).join('') + '<p class="hint">점수는 관절이 보인 비율, 따라간 비율, 떨림으로 계산한 앱 자체 기준입니다.</p>';
}
const swingList = (p) => p.swings.length && !A.R.old ? `<div class="ral">${p.swings.map((x, i) => `<button data-t="${x.t}"><b>${i + 1}번</b><small>${mmss(x.t)}</small><i style="width:${x.v / Math.max(...p.swings.map((y) => y.v)) * 100}%"></i><b>${n1(x.v)}</b></button>`).join('')}</div>` : '';
function personHtml(p) {
  if (!p.ok) return '<p>사람을 충분히 찾지 못했습니다. 사람·관절 확인에서 다시 고르고, 몸 전체가 보이는 구간을 골라 주세요.</p>';
  const per = p.swings.length / p.dur * 60;
  return `<h2>요약</h2><div class="kp"><div><b>${p.swings.length}</b><span>스윙 수(추정)</span></div><div><b>${Math.round(per)}</b><span>1분당 스윙</span></div><div><b>${n1(p.lateral, 0)}m</b><span>좌우 이동</span></div></div><table><tbody><tr><td>라켓 든 손(추정)</td><td>${p.hand || '더 긴 구간 필요'}</td></tr><tr><td>무릎 각도(펴면 180°)</td><td>${p.knee ? Math.round(p.knee) + '°' : '–'}</td></tr><tr><td>가장 낮을 때 무릎</td><td>${p.kneeMin ? Math.round(p.kneeMin) + '°' : '–'}</td></tr><tr><td>상체 숙임</td><td>${p.lean ? Math.round(p.lean) + '°' : '–'}</td></tr><tr><td>발 너비(상체 길이 대비)</td><td>${p.stance ? n1(p.stance) + '배' : '–'}</td></tr><tr><td>스윙 때 손 속도</td><td>${p.swingV ? n1(p.swingV) + 'm/s' : '–'}</td></tr></tbody></table><p class="hint">키 170cm로 어림한 거리와 속도입니다. 각도는 화면에 보이는 값이라 카메라 방향에 따라 달라집니다.</p>${p.swings.length && !A.R.old ? '<h2>스윙 목록</h2>' + swingList(p) : ''}`;
}

/* ---------- 썸네일·유튜브 영상 만들기 ---------- */
const F = { th: 'impact', size: 'wide', t: 0, data: 0, ...LS.get('film', {}), run: false };
const filmCtx = (R, src, S, file) => ({ R, between, focus: (h, a, b) => focusOf(R, h, a, b), src, S, file, view: (t, a, b) => toView(camAt(R.cam, t), a, b), paint: (x, t, u, op) => paintAt(x, R, t, u, op) }), filmText = (R, r, q) => ytext(R, r, (q.en ? R.out.en.story : (R.out || R.lesson).story).intro, q.en, q.ch);
const FILM = Film({ LS, toast, sheet, closeSheet, esc, mmss, ctx: filmCtx, text: filmText, give: (b, n) => give(b, n), name: (R, x) => fileName(R, x), title: (R) => title(R), rest, driveSheet: () => driveSheet() });
$('#toMake').onclick = () => { F.t = 0; show('make'); makeOpen(); };
const chan = () => LS.get('chan', '빡쳐탁구');
function moments(R) { // 썸네일로 쓸 만한 순간: 타구 순간(빠른 공·가장 점수 높은 랠리·가장 빠른 스윙부터)
  const o = []; if (R.out) { for (const q of R.sum.strokes.filter((q) => q.kmh).sort((a, b) => b.kmh - a.kmh).slice(0, 8)) o.push(q.th ?? q.t); } if (R.lesson?.result) for (const m of [...R.lesson.result.strokes].sort((a, b) => (b.racket_speed || 0) - (a.racket_speed || 0)).slice(0, 8)) o.push(m.t);
  if (!o.length) o.push(...R.segs.map(([a, b]) => (a + b) / 2)); return o.sort((a, b) => a - b).filter((t, i, a) => !i || t - a[i - 1] > 0.25);
}
async function frameAt(t) { for await (const fr of A.src.frames(t, t + 0.2, 60)) { const c = document.createElement('canvas'); c.width = A.src.w; c.height = A.src.h; fr.draw(c.getContext('2d'), 0, 0, A.src.w, A.src.h, c.width, c.height); return { c, t: fr.t }; } return null; }
function boxesAt(R, t) { const o = {}, raw = R.sum ? R.sum.raw : { P: R.person.series }; for (const h in raw) { const k = between(raw[h], t); if (!k) continue; const v = k.filter((p) => p[2] > 0.3); if (v.length < 6) continue; const xs = v.map((p) => p[0]), ys = v.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys); o[R.stu ? 'P' : h] = { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; } return o; }
function makeOpen() {
  const R = A.R, st = (R.out || R.lesson)?.story, el = $('#s-make'), M = moments(R), hk = R.lesson?.hook || []; if (!st) { el.innerHTML = '<p>만들 내용이 없습니다. 랠리나 스윙이 잡힌 분석에서 쓸 수 있습니다.</p>'; return; }
  const title = R.lesson ? hk[0]?.title || st.thumb.title : (R.info?.title || st.thumb.title || ''), band = R.lesson ? hk[0]?.badge || st.thumb.band : st.thumb.band || [R.info?.event, R.info?.round].filter(Boolean).join(' ') || '탁구 경기 분석', sel = (id, o, v) => `<div class="seg" id="${id}">${o.map(([k, n]) => `<button data-v="${k}" class="${k === v ? 'on' : ''}">${n}</button>`).join('')}</div>`, ck = (id, n, on) => `<label class="ck"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${n}</span></label>`;
  const V = { size: 'wide', voice: 'M1', data: 0, intro: 1, outro: 1, subs: 1, replay: 1, sound: 1, pose: 1, ball: 1, land: 1, speed: 1, board: 1, map: 1, lang: 'ko', ...LS.get('film', {}) }; if (R.yt) V.data = R.ytData ?? 1; if (typeof V.music !== 'string') V.music = 'auto'; const mus = V.music === 'auto' ? (R.out ? 'bright' : 'chill') : V.music;
  el.innerHTML = `<h2>썸네일</h2><div class="stage" id="thw"></div>${sel('thk', [['impact', '큰 제목'], ...(R.stu || R.person ? [] : [['versus', '대결']]), ['data', '분석 화면']], F.th)}${sel('ths', [['wide', '가로 16:9'], ['tall', '쇼츠 9:16']], F.size)}
  <p class="hint">장면 고르기</p><div class="shots" id="thm">${M.slice(0, 6).map((t, i) => `<button data-t="${t}" class="${i ? '' : 'on'}"><b>${mmss(t, 1)}</b></button>`).join('')}</div><input type="range" id="tht" min="0" max="${A.src.dur}" step="0.033" aria-label="썸네일 장면 시각">
  <label><span>제목</span><textarea id="thT" rows="2" maxlength="60">${esc(title)}</textarea></label>${hk.length ? `<div class="chips">${hk.map((h, i) => `<button data-hk="${i}">${esc(h.title)}</button>`).join('')}</div>` : ''}<div class="names"><label><span>띠 문구</span><input id="thB" maxlength="24" value="${esc(band)}"></label><label><span>아래 한 줄</span><input id="thS" maxlength="40" value="${esc(st.thumb.stat || '')}"></label></div>
  ${ck('thD', '원본 화면 대신 재현 그림 쓰기', V.data)}<button class="big" id="thG">썸네일 저장</button>
  <h2>유튜브 영상</h2><p class="hint">소개, 음성 해설이 붙은 ${R.lesson && !R.out ? '스윙' : '랠리'} 장면, 마지막 분석 데이터 정리 순서로 만듭니다.</p>${sel('fs', [['wide', '롱폼 16:9'], ['tall', '쇼츠 9:16']], V.size)}
  <label><span>해설 목소리</span><select id="fv">${[['M1', '남자 1'], ['M2', '남자 2'], ['M3', '남자 3'], ['M4', '남자 4'], ['M5', '남자 5'], ['F1', '여자 1'], ['F2', '여자 2'], ['F3', '여자 3'], ['F4', '여자 4'], ['F5', '여자 5'], ['', '음성 없이 자막만']].map(([v, n]) => `<option value="${v}" ${v === V.voice ? 'selected' : ''}>${n}</option>`).join('')}</select></label><div class="names">${R.out?.en ? `<label><span>해설 언어</span><select id="fl2"><option value="ko">한국어</option><option value="en" ${V.lang === 'en' ? 'selected' : ''}>영어</option></select></label>` : ''}<label><span>배경 음악</span><select id="fmu">${[['bright', '밝게'], ['chill', '차분하게'], ['drive', '경쾌하게'], ['none', '없음']].map(([v, n]) => `<option value="${v}" ${v === mus ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><p class="hint">음성은 이 휴대폰 안에서 무료로 만듭니다. 처음 한 번 약 145MB를 받으므로 와이파이에서 시작하세요.</p>
  ${sel('fd', [[0, '원본 화면'], [1, '재현 화면']], V.data)}<p class="hint" id="fdh"></p><details class="sec"><summary>영상에 넣을 항목</summary><div class="cks">${[['intro', '소개(어떤 경기·레슨인지)'], ['outro', '마지막 분석 데이터 정리'], ['subs', '해설 자막'], ['replay', '느린 다시 보기'], ...(R.out ? [['board', '점수판(화면에 없을 때)'], ['map', '작은 지도']] : []), ['pose', R.out ? '관절 모델' : '관절 모델·코치 말풍선'], ['ball', '공 궤적'], ['land', '바운드 자리'], ['speed', '공 속도'], ['sound', '현장 소리']].map(([k, n]) => ck('v_' + k, n, V[k])).join('')}</div></details><label><span>채널 이름</span><input id="fc" maxlength="20" value="${esc(chan())}"></label>
  <p class="hint" id="fl"></p><button class="big" id="fg">영상 만들기</button><button class="wide" id="fpc">PC에 맡기기<small>앱을 완전히 닫아도 PC가 만듭니다. PC에서 run_studio.bat이 켜져 있어야 합니다.</small></button><div id="fjm"></div>`;
  const o = () => { const d = +$('#fd .on').dataset.v, r = { size: $('#fs .on').dataset.v, voice: $('#fv').value, data: d }; r.music = $('#fmu').value; r.lang = $('#fl2')?.value || V.lang; r.en = r.lang === 'en' && !!R.out?.en; for (const k of ['intro', 'outro', 'subs', 'replay', 'sound', 'board', 'map', 'pose', 'ball', 'land', 'speed']) r[k] = $('#v_' + k) ? +$('#v_' + k).checked : V[k]; return r; }, len = () => { const q = o(), T = lengthOf(plan(R, { ...q, tall: q.size === 'tall' })); $('#fl').textContent = `완성 길이 약 ${mmss(T)}. 앱을 닫으면 멈췄다가 다시 열 때 이어집니다.`; $('#fdh').textContent = q.data ? '탁구대·뼈대·공 궤적만으로 다시 그린 화면입니다. 프로 경기 영상은 원본 화면 대신 이 방식을 쓰세요(저작권 판단은 전문가 확인 필요).' : (R.yt ? '유튜브에서 받은 영상입니다. 내가 찍어 올린 영상일 때만 원본 화면을 쓰세요(저작권 판단은 전문가 확인 필요).' : '직접 찍은 영상에 씁니다. 함께 나온 사람에게 올려도 되는지 물어보세요.'); if (R.yt) R.ytData = q.data; LS.set('film', { ...LS.get('film', {}), ...q, ...(R.yt ? { data: LS.get('film', {}).data ?? 0 } : {}) }); return q; };
  F.t = M[Math.floor(M.length / 2)] ?? 0; let tick = 0, last = null; const draw = async (t = F.t) => { const me = ++tick; F.t = t; $('#tht').value = t; const g = last?.t0 === t ? last : { ...(await frameAt(Math.min(t, A.src.dur - 0.1)) || {}), t0: t }; if (me !== tick || step !== 'make' || !g.c) return; last = g; const dt = $('#thD').checked, tall = F.size === 'tall', c = thumb({ kind: F.th, title: $('#thT').value.trim(), band: $('#thB').value.trim(), stat: $('#thS').value.trim(), ch: chan(), W: tall ? 1080 : 1280, H: tall ? 1920 : 720, R, boxes: boxesAt(R, g.t), pose: dt || F.th === 'data', focus: Object.entries(boxesAt(R, g.t)).sort((a, b) => b[1].h - a[1].h)[0]?.[0] || 'L', draw: (x, op, k) => { if (dt) stagePaint(x, R, (a, b) => toView(camAt(R.cam, g.t), a, b)); else x.drawImage(g.c, 0, 0, R.W, R.H); const v = { pose: dt || op.pose, ball: op.ball, land: op.ball, data: dt }; x.filter = 'none'; paintAt(x, R, g.t, 1.8 / k, v); } }); $('#thw').replaceChildren(c); F.cv = c; };
  const seg = (id, fn) => { $('#' + id).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $$(`#${id} button`).forEach((q) => q.classList.toggle('on', q === b)); fn(b.dataset.v); }; }; seg('thk', (v) => { F.th = v; draw(); }); seg('ths', (v) => { F.size = v; draw(); }); seg('fs', len); seg('fd', len);
  $('#thm').onclick = (e) => { const b = e.target.closest('button'); if (b) { $$('#thm button').forEach((q) => q.classList.toggle('on', q === b)); draw(+b.dataset.t); } }; $('#tht').onchange = (e) => draw(+e.target.value); for (const i of ['thT', 'thB', 'thS']) $('#' + i).oninput = () => draw(); $('#thD').onchange = () => draw();
  el.onclick = (e) => { const i = e.target.dataset.hk; if (i != null) { $('#thT').value = hk[i].title; $('#thB').value = hk[i].badge || $('#thB').value; draw(); } }; $$('#s-make .cks input').forEach((c) => { c.onchange = len; }); $('#fv').onchange = len; $('#fmu').onchange = len; if ($('#fl2')) $('#fl2').onchange = len; $('#fc').onchange = () => { LS.set('chan', $('#fc').value.trim()); draw(); };
  $('#thG').onclick = () => F.cv.toBlob((b) => give(b, fileName(R, 'jpg').replace('탁구_', '썸네일_')), 'image/jpeg', 0.93);
  const go = (pc) => { const q = len(), o = { ...q, tall: q.size === 'tall', ch: chan() }; (pc ? FILM.toPC : FILM.start)(R, A.file, A.S, o); };
  $('#fg').onclick = () => go(0); $('#fpc').onclick = () => go(1); FILM.draw();
  len(); draw(); (async () => { for (const b of $$('#thm button')) { if (step !== 'make') return; const g = await frameAt(+b.dataset.t); if (!g || !b.isConnected) return; const c = document.createElement('canvas'); c.width = 200; c.height = Math.round(200 * A.H / A.W); c.getContext('2d').drawImage(g.c, 0, 0, c.width, c.height); b.prepend(c); } })();
}
function ytext(R, r, I, en, ch = chan()) { const ln = [I.title + (I.tag ? ` | ${I.tag}` : ''), '', ...(I.lines || []), '']; if (r.chapters.length > 2) ln.push(...r.chapters.map(([t, n], i) => `${mmss(i ? t : 0)} ${n}`), ''); ln.push(en ? 'Voice-over is AI generated. Speeds and positions are estimates from video analysis.' : '이 영상의 음성은 AI로 만들었고, 속도와 위치는 영상 분석으로 추정한 값입니다.', '', en ? '#tabletennis #pingpong #' + ch.replace(/\s/g, '') : R.lesson && !R.out ? '#탁구 #탁구레슨 #' + ch.replace(/\s/g, '') : '#탁구 #탁구경기 #' + ch.replace(/\s/g, '')); return ln.join('\n'); }

/* ---------- 기록 보관·저장 ---------- */
function slim(R) { // 관절·궤적 원본을 뺀 작은 기록(드라이브·보관용)
  const r2 = (v) => Math.round(v * 100) / 100, o = { ...R }; delete o.old; delete o.cam; delete o.shots; if (o.out) { o.out = { ...o.out }; delete o.out.pos; } if (o.lesson) { o.lesson = { ...o.lesson }; delete o.lesson.times; if (o.lesson.result) o.lesson.result = { strokes: o.lesson.result.strokes }; }
  if (R.sum) { const s = R.sum; o.sum = { hits: s.hits, fps: s.fps, dur: s.dur, scale: s.scale, hitsMean: s.hitsMean, hitsMax: s.hitsMax, rallies: s.rallies, strokes: s.strokes, players: s.players, bounces: s.bounces.map((b) => ({ t: r2(b.t), x: r2(b.x), y: r2(b.y), h: b.h })), series: { L: s.series.L.map((p) => ({ t: r2(p.t), x: r2(p.x), y: r2(p.y), feet: p.feet })), R: s.series.R.map((p) => ({ t: r2(p.t), x: r2(p.x), y: r2(p.y), feet: p.feet })) } }; }
  if (R.rel) o.rel = Object.fromEntries(Object.entries(R.rel).map(([h, r]) => [h, { ...r, bad: r.bad.slice(0, 30) }]));
  if (R.person) { o.person = { ...R.person }; delete o.person.series; } return o;
}
const record = (R) => ({ ...slim(R), ...(R.shots ? { shots: R.shots } : {}) }); // 휴대폰 안 보관용: 분석 장면 그림도 함께
const db = () => new Promise((ok, no) => { const q = indexedDB.open('ttm', 1); q.onupgradeneeded = () => q.result.createObjectStore('r', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const store = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('r', mode), q = f(t.objectStore('r')); t.oncomplete = () => { d.close(); ok(q?.result); }; t.onerror = () => no(t.error); }); };
async function keep(r) { try { await store('readwrite', (s) => s.put(r)); const all = await store('readonly', (s) => s.getAllKeys()); if (all.length > 30) await store('readwrite', (s) => { all.slice(0, all.length - 30).forEach((k) => s.delete(k)); }); } catch (e) { console.warn(e); } }
const title = (r) => r.person || r.mode === 'person' ? '선수 자세' : r.stu ? (r.names[r.stu] === "레슨생" ? "탁구 레슨" : `${r.names[r.stu]} 레슨`) : `${r.names.L} 대 ${r.names.R}`;
const when = (r) => { const d = new Date(r.at); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const disarm = (t) => { clearTimeout(t.armT); t.classList.remove('arm'); t.innerHTML = ic('trash'); };
/** 지난 분석의 표지: 그 경기에서 공이 실제로 떨어진 자리 */
const mini = (r) => { const q = (r.sum?.strokes || []).filter((x) => Number.isFinite(x.x)).slice(0, 60); return q.length < 3 ? '' : `<i class="mp">${tableSvg(q.map((x) => `<circle cx="${x.x.toFixed(2)}" cy="${(1.525 - x.y).toFixed(2)}" r=".075" fill="${colr(x.h, r)}"/>`).join(''), -0.06, 2.8, -0.06, 1.585).replace('role="img"', 'aria-hidden="true"')}</i>`; };
async function recents() {
  let a = []; try { a = (await store('readonly', (s) => s.getAll())).sort((x, y) => y.id - x.id); } catch {}
  const kind = (r) => r.person || r.mode === 'person' ? ['p', 'user-round', '선수만'] : r.stu ? ['l', 'graduation-cap', '레슨'] : ['m', 'swords', '경기'];
  $('#recent').innerHTML = a.length ? '<h2>지난 분석</h2>' + a.map((r) => { const [c, i, n] = kind(r); return `<div class="rec"><button class="rc" data-v="${r.id}">${mini(r) || `<i class="${c}">${ic(i)}</i>`}<span><b>${esc(title(r))}</b><small>${n}, ${when(r)}, ${r.sum ? r.sum.rallies.length + (r.mode === 'lesson' ? '회 연속 타구' : '랠리') : (r.person?.swings?.length || 0) + '스윙'}</small></span>${ic('chevron-right')}</button><button class="del" data-x="${r.id}" aria-label="${esc(title(r))} 기록 지우기">${ic('trash')}</button></div>`; }).join('') : '<p class="hint none">분석을 마치면 기록이 여기에 모입니다.</p>';
  CNT.match = a.filter((r) => kind(r)[0] === 'm').length; CNT.lesson = a.length - CNT.match; $('#emM').innerHTML = CNT.match ? `지난 분석<i>${CNT.match}</i>` : ''; $('#emL').innerHTML = CNT.lesson ? `지난 분석<i>${CNT.lesson}</i>` : '';
  $('#recent').onclick = async (e) => { const t = e.target.closest('[data-v],[data-x]'); if (!t) return; const d = t.dataset; if (d.v) { A.R = { ...a.find((r) => r.id === +d.v), old: true }; result(); }
    if (d.x) { if (!t.classList.contains('arm')) { $$('#recent .arm').forEach(disarm); t.classList.add('arm'); t.textContent = '지울까요?'; t.armT = setTimeout(() => disarm(t), 3500); return; } clearTimeout(t.armT); await store('readwrite', (s) => s.delete(+d.x)); await CMP.drop(+d.x); recents(); } };
}
const fileName = (R, ext) => { const d = new Date(R.at), p = (v) => String(v).padStart(2, '0'); return `탁구_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}_${title(R).replace(/[\\/:*?"<>|]/g, '_')}.${ext}`; };
async function give(blob, name) { const B = [blob].flat(), N = [name].flat(), fs = B.map((b, i) => new File([b], N[i], { type: b.type })); if (navigator.canShare?.({ files: fs })) { try { await navigator.share({ files: fs }); return; } catch (e) { if (e.name === 'AbortError') return; } } for (const [i, b] of B.entries()) { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = N[i]; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); if (B.length > 1) await new Promise((r) => setTimeout(r, 350)); } }
/* ---------- 결과를 이미지로 ---------- */
/** 분석 장면 그림을 만들어 기록에 붙인다. 지난 분석을 다시 열 때는 영상이 없으므로 분석 직후에 만들어 둔다 */
async function shoot(R) { if (R.shots || !A.src) return; try { R.shots = await RP.shots(R, { S: A.S, frames: (a, b, n) => A.src.frames(a, b, n), paint: (x, t, u, o) => paintAt(x, R, t, u, o), box: (t, side) => { const b = boxesAt(R, t); return side ? b[side] : b.P || Object.values(b)[0]; }, between }); } catch (e) { console.error(e); R.shots = []; } }
const IM = { sum: 1, shot: 1, map: 1, coach: 1, doc: 1, say: null, base: 0, long: 0, ...LS.get('img', {}) }; let imJob = 0, imOut = [], imUrl = [];
function imgClear() { imJob++; imUrl.forEach((u) => URL.revokeObjectURL(u)); imUrl = []; imOut = []; $('#s-img').innerHTML = ''; }
$('#saveImg').onclick = () => {
  show('img'); const P = RP.PARTS(A.R), few = (A.R.out?.lines || A.R.lesson?.result?.strokes || []).length <= 15, on = (k) => IM[k] ?? (k === 'say' && few), go = () => imgMake(P.map(([q]) => q).filter(on));
  $('#s-img').innerHTML = `<h2>넣을 항목</h2><div class="chips" id="imP">${P.map(([k, n]) => `<button data-k="${k}" class="${on(k) ? 'on' : ''}" aria-pressed="${!!on(k)}">${n}</button>`).join('')}</div><div class="seg" id="imL"><button data-v="0" class="${IM.long ? '' : 'on'}">여러 장으로</button><button data-v="1" class="${IM.long ? 'on' : ''}">한 장으로 길게</button></div><button class="big" id="imS" disabled>이미지 만드는 중</button><p class="hint" id="imH" role="status"></p><div id="imG"></div>`;
  $('#imP').onclick = (e) => { const k = e.target.dataset.k; if (!k) return; const v = on(k) ? 0 : 1; if (!v && P.filter(([q]) => on(q)).length < 2) return toast('항목을 하나 이상 남겨 주세요.'); IM[k] = v; LS.set('img', IM); e.target.classList.toggle('on', !!v); e.target.setAttribute('aria-pressed', !!v); go(); };
  $('#imL').onclick = (e) => { const v = e.target.dataset.v; if (v == null) return; IM.long = +v; LS.set('img', IM); $$('#imL button').forEach((b) => b.classList.toggle('on', b === e.target)); go(); };
  const name = (i, n) => fileName(A.R, 'jpg').replace(/\.jpg$/, n > 1 ? `_${i + 1}.jpg` : '.jpg');
  $('#imS').onclick = () => give(imOut.map((q) => q.blob), imOut.map((_, i) => name(i, imOut.length)));
  $('#imG').onclick = (e) => { const i = e.target.dataset.i; if (i != null) give([imOut[i].blob], [name(+i, 2)]); }; go();
};
async function imgMake(keys) {
  const me = ++imJob, R = A.R, b = $('#imS'), dead = () => me !== imJob; b.disabled = true; b.textContent = '이미지 만드는 중'; $('#imH').textContent = '';
  try {
    if (!R.old) await shoot(R); if (dead()) return; const s = R.sum, S = R.shots || [], ctx = { title: title(R), when: when(R), says: s ? says(R) : [], sides: sides(R), land: s && landSvg(s), move: s && moveSvg(s), color: (h) => colr(h, R), ch: chan() };
    const o = await RP.images(R, { ...Object.fromEntries(keys.map((k) => [k, 1])), long: IM.long }, S, ctx, (i, n) => { if (!dead()) b.textContent = `이미지 만드는 중 ${i}/${n}`; }, dead); if (!o || dead()) return;
    imUrl.forEach((u) => URL.revokeObjectURL(u)); imOut = o; imUrl = o.map((q) => URL.createObjectURL(q.blob)); $('#imG').innerHTML = o.map((q, i) => `<figure><img src="${imUrl[i]}" width="${q.w}" height="${q.h}" alt="분석 결과 ${i + 1}번째 이미지">${o.length > 1 ? `<button data-i="${i}">${i + 1}번만 저장</button>` : ''}</figure>`).join('');
    b.textContent = o.length > 1 ? `이미지 ${o.length}장 모두 저장·공유` : '이미지 저장·공유'; b.disabled = false; $('#imH').textContent = `${(o.reduce((n, q) => n + q.blob.size, 0) / 1e6).toFixed(1)}MB. 공유 창에서 이미지 저장을 누르면 사진 앱에 들어갑니다.${S.length || !keys.includes('shot') ? '' : ' 이 기록은 분석 장면이 보관되지 않아 장면 없이 만들었습니다. 영상을 다시 분석하면 장면도 들어갑니다.'}`;
  } catch (e) { if (dead()) return; console.error(e); b.textContent = '이미지를 만들지 못했습니다'; $('#imH').textContent = '항목을 줄여 다시 해 보세요. ' + e.message; }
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
const YT = { drive: () => LS.get('drive', null), LS, sheet, closeSheet, esc, driveSheet: () => driveSheet(), open: (f, m) => openFile(f, m), kind: () => A.kind, ytHome: () => ytHome(YT, $('#ythome')) };
$('#ytOpen').onclick = () => { if (!A.busy) ytSheet(YT); };
$('#menu').onclick = () => { if (A.busy) return; const cpu = LS.get('cpu1', false), alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches; sheet(`<h2>메뉴</h2>${alone ? '' : '<p class="hint">홈 화면에 추가하려면 사파리의 공유 단추를 누르고 ‘홈 화면에 추가’를 고르세요.</p>'}<button class="mi" id="a">${ic('cloud-upload')}<span>구글 드라이브 바로 저장</span><small>${LS.get('drive', null) ? '연결됨' : '연결 안 됨'}</small></button><button class="mi" id="b">${ic('cpu')}<span>관절 계산</span><small>${cpu ? '코어 하나만 사용' : '여러 코어 사용'}</small></button><button class="mi" id="i">${ic('smartphone')}<span>이 휴대폰 점검</span></button>${window.CHAT?.open ? `<button class="mi" id="cb"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 9h10"/><path d="M7 13h6"/></svg><span>AI 비서에게 묻기</span></button>` : ''}<p class="hint" id="uv"></p><button class="quiet" id="z">닫기</button>`, (c) => {
  window.UPD?.label().then((v) => { if (v) c.querySelector('#uv').textContent = `앱 버전 ${v}. 새 버전은 저절로 바뀝니다.`; });
  if (c.querySelector('#cb')) c.querySelector('#cb').onclick = () => { closeSheet(); window.CHAT.open(); };
  c.querySelector('#a').onclick = driveSheet; c.querySelector('#z').onclick = closeSheet; c.querySelector('#b').onclick = () => { LS.set('cpu1', !cpu); toast('앱을 다시 열면 적용됩니다.'); closeSheet(); };
  c.querySelector('#i').onclick = async () => { const ok = async (codec, w, h) => { try { return (await VideoDecoder.isConfigSupported({ codec, codedWidth: w, codedHeight: h })).supported ? '가능' : '안 됨'; } catch { return '안 됨'; } }; sheet(`<h2>이 휴대폰 점검</h2><table><tbody><tr><td>빠른 영상 해석</td><td>${'VideoDecoder' in window ? '가능' : '안 됨'}</td></tr><tr><td>H.264 1080p</td><td>${await ok('avc1.640033', 1920, 1080)}</td></tr><tr><td>HEVC 4K(고효율)</td><td>${await ok('hvc1.1.6.L153.B0', 3840, 2160)}</td></tr><tr><td>여러 코어 계산</td><td>${self.crossOriginIsolated ? '가능' : '안 됨(느림)'}</td></tr><tr><td>화면 켜 두기</td><td>${navigator.wakeLock ? '가능' : '안 됨'}</td></tr><tr><td>지난 분석 속도</td><td>${LS.get('rate2') ? `1초 영상에 ${LS.get('rate2').toFixed(2)}초` : '기록 없음'}</td></tr></tbody></table><button id="z">닫기</button>`, (k) => { k.querySelector('#z').onclick = closeSheet; }); };
}); };

document.documentElement.dataset.v = 'ready';
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /sw=1/.test(location.search))) { // 처음 열 때 한 번 다시 읽어야 여러 코어 계산이 켜진다
  // 새 버전으로 스스로 바꾸기(upd.js): 홈에서 하던 일이 없을 때만. 분석·영상 만들기·연습 코치 중에는 건드리지 않는다
  if (window.UPD) UPD.start({ toast, box: () => $('#app'), busy: () => A.busy || step === 'run' || step === 'live' || step === 'make' || step === 'cmp', idle: () => step === 'home' && $('#sheet').hidden && !A.file, calm: () => true, ask: () => ['home', 'pick', 'res'].includes(step) && $('#sheet').hidden, warn: () => A.file ? '열어 둔 영상은 다시 골라야 합니다.' : '' }); else navigator.serviceWorker.register('sw.js').catch(() => {});
  const again = () => { if (self.crossOriginIsolated || A.file || sessionStorage.getItem('ttm_re')) return; sessionStorage.setItem('ttm_re', '1'); location.reload(); };
  if (navigator.serviceWorker.controller) again(); else navigator.serviceWorker.addEventListener('controllerchange', again, { once: true });
}
setKind(LS.get('kind', 'match')); layout(); show('home');
if (/[?&]pcfilm=1/.test(location.search)) pcPage({ ctx: filmCtx, text: filmText }); else FILM.boot();
window.__drive = driveSheet; // AI 비서(chat/local.js)의 [드라이브 연결]
$('#liveOpen').onclick = liveOpen; $('#cmpGo').onclick = () => cmpOpen(); window.__tt = A; window.__film = FILM; window.__ov = () => overlay(); window.__tk = talk; window.__think = (j) => think(j); window.__res = () => { prep(); result(); }; // 시험용
