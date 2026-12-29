// 연습 중 음성 코치: 휴대폰을 세워 두고 연습하면 스윙 직후 한 가지를 짧게 말해 준다. 영상은 저장하지도 보내지도 않는다.
// 관절: MediaPipe Pose Landmarker(vendor/live, Apache-2.0). 판정과 할 말: livecore.js. 목소리: cue/*.mp3(미리 만든 AI 음성, 5초 간격).
import { pick, Swings, judge, Cues, LINES, LEVELS } from './livecore.js';
const SLOT = 5, KEYS = Object.keys(LINES), NAME = { knee: '무릎 굽힘', trunk: '몸통 회전' }, SHOW = { ...LINES, knee_tip: '준비 자세부터 낮추기', trunk_tip: '골반 먼저, 팔은 나중에', nolegs: '무릎과 발이 안 보여요', nobody: '사람이 안 보여요' };
const LINE = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
const at = (p) => new URL(p, import.meta.url).href, nap = (ms) => new Promise((r) => setTimeout(r, ms));
let mod = null, X = null, box = null, st = null; // st: 지금 연습 상태

/* ---------- 소리 ---------- */
let ctx = null, clips = null, voiceOf = '', node = null, until = 0;
function unlock() { // 아이폰은 손으로 누른 순간에만 소리를 켤 수 있다. 마이크는 쓰지 않으므로 음량이 줄지 않는다
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  try { const AC = window.AudioContext || window.webkitAudioContext; if (!ctx || ctx.state === 'closed') { ctx = new AC(); clips = null; voiceOf = ''; } if (ctx.state !== 'running') ctx.resume?.().catch(() => {}); } catch (e) { console.warn(e); }
}
async function voice(v) {
  if (clips && voiceOf === v) return; const r = await fetch(at(`./cue/${v}.mp3`)); if (!r.ok) throw new Error('코치 음성을 받지 못했습니다(' + r.status + ').');
  const buf = await r.arrayBuffer(), b = await new Promise((ok, no) => { const p = ctx.decodeAudioData(buf, ok, no); p?.then?.(ok, no); }), d = b.getChannelData(0), sr = b.sampleRate, h = Math.round(sr / 100), c = {};
  KEYS.forEach((k, i) => { const a = Math.round(i * SLOT * sr), n = Math.min(d.length, a + Math.round((SLOT - 0.1) * sr)); let s = -1, e = a; for (let q = a; q + h < n; q += h) { let m = 0; for (let j = q; j < q + h; j++) m = Math.max(m, Math.abs(d[j])); if (m > 0.02) { if (s < 0) s = q; e = q + h; } } c[k] = [Math.max(0, s / sr - 0.02), (e - s) / sr + 0.08]; });
  clips = { b, c }; voiceOf = v;
}
/** 말하기. 소리가 실제로 나가는 시각(performance.now 기준)을 돌려준다. 소리를 못 내면 0 */
function say(keys) {
  const now = performance.now(); if (now < until - 60) return 0; shout(keys[0]);
  if (!ctx || ctx.state !== 'running' || !clips) { ctx?.resume?.().catch(() => {}); st && (st.mute = true); return 0; }
  if (st) st.mute = false; let t = ctx.currentTime + 0.005; const t0 = t; for (const k of keys) { const [a, n] = clips.c[k]; node = ctx.createBufferSource(); node.buffer = clips.b; node.connect(ctx.destination); node.start(t, a, n); t += n + 0.12; }
  until = now + (t - t0) * 1000; X.dbg.said.push([keys.join('+'), Math.round(now)]); return now + 5 + 1000 * (ctx.outputLatency || ctx.baseLatency || 0);
}
const hush = () => { try { node?.stop(); } catch {} until = 0; };

/* ---------- 관절 ---------- */
let PL = null, kind = '', want = '', loading = null;
async function get(url, on) { const r = await fetch(at(url)); if (!r.ok) throw new Error('분석 파일을 받지 못했습니다(' + r.status + '). 인터넷 연결을 확인해 주세요.'); const n = +r.headers.get('content-length') || 0, rd = r.body.getReader(), P = []; let k = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; P.push(value); k += value.length; on?.(k, n); } const o = new Uint8Array(k); let i = 0; for (const p of P) { o.set(p, i); i += p.length; } return o; }
async function pose(size, cpu) {
  mod ||= await import('./vendor/live/vision.mjs'); const mb = (v) => Math.round(v / 1e6), bytes = await get(`./models/live_${size}.bin`, (a, b) => tell(`실시간 관절 모델 받는 중 ${mb(a)}MB${b > a ? ' / ' + mb(b) + 'MB' : ''}`)); tell('관절 모델을 준비하는 중입니다.');
  const files = { wasmLoaderPath: at('./vendor/live/vision_wasm_internal.js'), wasmBinaryPath: at('./vendor/live/vision_wasm_internal.wasm') }, c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').fillRect(0, 0, 64, 64);
  for (const d of cpu ? ['CPU'] : ['GPU', 'CPU']) { let p = null; try { p = await mod.PoseLandmarker.createFromOptions(files, { canvas: document.createElement('canvas'), baseOptions: { modelAssetBuffer: bytes.slice(), delegate: d }, runningMode: 'VIDEO', numPoses: 1 }); p.detectForVideo(c, 1); PL?.close(); PL = p; clock = 1; kind = `${size}/${d}`; return; } catch (e) { console.warn('pose ' + d, e); try { p?.close(); } catch {} if (d === 'CPU') throw new Error('관절 모델을 시작하지 못했습니다. ' + (e.message || '')); } }
}
let clock = 1; const ready = (size = 'full') => { const k = size + (O.cpu ? 'c' : ''); if (want === k && loading) return loading; want = k; return loading = pose(size, O.cpu).catch((e) => { loading = null; throw e; }); };

/* ---------- 카메라 ---------- */
let O = null, cam = null, wake = null, loop = 0, V, C, G, small, sx;
async function camera() {
  cam?.getTracks().forEach((t) => t.stop()); if (!navigator.mediaDevices?.getUserMedia) throw new Error('이 브라우저에서는 카메라를 쓸 수 없습니다. 사파리에서 열어 주세요.');
  try { const ask = (v) => navigator.mediaDevices.getUserMedia({ audio: false, video: v }); cam = await ask({ facingMode: O.cam === 'user' ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } }).catch((e) => { if (e.name === 'OverconstrainedError') return ask(true); throw e; }); }
  catch (e) { throw new Error(e.name === 'NotAllowedError' ? '카메라 사용이 막혀 있습니다. 아이폰 설정에서 사파리(또는 크롬)의 카메라를 ‘허용’으로 바꾸고 다시 눌러 주세요.' : e.name === 'NotFoundError' ? '카메라를 찾지 못했습니다.' : '카메라를 켜지 못했습니다. 다른 앱이 카메라를 쓰고 있으면 닫고 다시 눌러 주세요. (' + e.name + ')'); }
  const me = cam; cam.getVideoTracks()[0].onended = () => { if (cam === me && st) { tell('카메라가 끊겼습니다. 다시 켜는 중입니다.'); camera().catch((e) => tell(e.message)); } };
  V.srcObject = cam; V.parentNode.classList.toggle('mir', O.cam === 'user'); await V.play(); try { wake?.release?.(); wake = await navigator.wakeLock?.request('screen'); } catch {}
}
function next(f) { const me = ++loop; const go = (now, m) => { if (me !== loop) return; if (V.requestVideoFrameCallback) V.requestVideoFrameCallback(go); else requestAnimationFrame(go); f(Math.min(m?.captureTime || now, now)); }; if (V.requestVideoFrameCallback) V.requestVideoFrameCallback(go); else requestAnimationFrame(go); }

/* ---------- 한 장씩 ---------- */
const S = { last: 0, ms: 0, n: 0, seen: 0, body: 0, legs: 0, knee: NaN, quick: 0, bad: 0, fps: 0 };
function frame(t) {
  if (!PL || V.readyState < 2 || !V.videoWidth) return; const calm = st && t - S.quick > 15000; if (t - S.last < (calm ? 95 : 24)) return; const gap = t - S.last; S.last = t; // 15초 넘게 움직임이 없으면 초당 10장으로 줄여 열을 줄인다
  const w = V.videoWidth, h = V.videoHeight, k = Math.min(1, 800 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k); if (small.width !== W || small.height !== H) { small.width = W; small.height = H; } sx.drawImage(V, 0, 0, W, H);
  const t0 = performance.now(); let r; try { clock = Math.max(clock + 1, Math.round(t)); r = PL.detectForVideo(small, clock); } catch (e) { console.warn(e); if (!S.bad++) { O.cpu = 1; ready().catch((x) => tell(x.message)); PL = null; } return; }
  const ms = performance.now() - t0; S.ms = S.ms ? S.ms * 0.95 + ms * 0.05 : ms; S.n++; if (gap < 400 && !calm) S.fps = S.fps ? S.fps * 0.95 + 50 / gap : 1000 / gap;
  if (S.n > 90 && S.ms > 90 && want.startsWith('full')) { S.n = 0; S.ms = 0; ready('lite').catch(() => {}); } // 너무 느린 기기에서는 가벼운 모델로
  const p = r.landmarks?.[0], q = p && r.worldLandmarks?.[0] ? pick(p, r.worldLandmarks[0], t / 1000, W / H) : null; r.close?.();
  const a = Math.min(1, gap / 700); S.body += ((q?.body ? 1 : 0) - S.body) * a; S.legs += ((q?.legs ? 1 : 0) - S.legs) * a; S.knee = q?.knee; if (q?.body) S.seen = t;
  draw(p, q); if (st) run(q, t); else guide();
}
function draw(p, q) {
  const w = small.width, h = small.height; if (C.width !== w || C.height !== h) { C.width = w; C.height = h; } G.clearRect(0, 0, w, h); if (!p) return; const u = Math.max(w, h) / 200, bad = st?.flash > performance.now() ? st.flashK : ''; G.lineCap = 'round';
  for (const [a, b] of LINE) { if (Math.min(p[a].visibility, p[b].visibility) < 0.5) continue; const leg = a >= 23 && b >= 25, tr = b <= 24 && (a === 11 || a === 12 || a === 23) && (b === 12 || b >= 23); G.strokeStyle = bad === 'knee' && leg || bad === 'trunk' && tr ? '#ff5d6c' : '#ffb02e'; G.lineWidth = u * 0.9; G.beginPath(); G.moveTo(p[a].x * w, p[a].y * h); G.lineTo(p[b].x * w, p[b].y * h); G.stroke(); }
}
const need = () => O.items.includes('knee');
function guide() {
  const m = S.body < 0.5 ? ['bad', '몸 전체가 화면에 들어오게 서 주세요.'] : need() && S.legs < 0.5 ? ['bad', '무릎과 발이 안 보입니다. 휴대폰을 더 뒤나 옆으로 옮겨 주세요.'] : ['ok', '잘 보입니다. 뼈대가 내 몸에 맞는지 보고 시작하세요.' + (need() && S.knee ? ` 지금 무릎 ${Math.round(S.knee)}도` : '')];
  const e = $('#lvG'); if (e.textContent !== m[1]) { e.textContent = m[1]; e.className = 'lvg ' + m[0]; }
}
function run(q, t) {
  const now = t / 1000;
  if (!st.on) { if (S.body > 0.75 && (!need() || S.legs > 0.6 || t - st.t0 > 9000)) { st.on = t; S.quick = t; say(['ready']); } else if (t - Math.max(st.t0, S.seen, st.warn || 0) > 9000) { st.warn = t; say(['nobody']); } return; }
  if (t - Math.max(S.seen, st.on, st.warn || 0) > 9000 && t - (st.warn || 0) > 25000) { st.warn = t; say(['nobody']); }
  if (!q?.body) return; const s = st.F.push(q); if ((st.F.F.at(-2)?.v || 0) > 1.2) S.quick = t; if (!s) return;
  S.quick = t; const j = judge(s, { level: O.level }), cueAt = performance.now() < until - 60, c = st.C.swing(j, now, cueAt), row = { t: +(s.t - st.on / 1000).toFixed(2), sp: +s.speed.toFixed(1), side: s.side, kb: s.knee && Math.round(s.knee.back), tr: s.trunk && Math.round(s.trunk), k: j.knee, r: j.trunk };
  st.L.push(row); st.blind = need() && !s.knee ? st.blind + 1 : 0;
  const w = O.items.find((k) => j[k] === 'bad'); if (w) { st.flash = performance.now() + 900; st.flashK = w; }
  if (c) { const b = say(c); if (b) { st.lat.push(b - s.t * 1000); row.say = c[0]; } } else if (st.blind >= 3 && st.told < 2 && t - (st.warn || 0) > 30000 && !cueAt) { st.told++; st.warn = t; st.blind = 0; say(['nolegs']); }
  panel();
}

/* ---------- 화면 ---------- */
const $ = (q) => box.querySelector(q), icon = (n) => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
let saidT = 0; function tell(m) { const e = $('#lvG'); if (e && !st) { e.textContent = m; e.className = 'lvg'; } else if (m && st) X.toast(m); }
function shout(k) { const e = $('#lvS'); if (!e) return; e.textContent = SHOW[k] || ''; e.className = 'lvs on ' + (/^(knee|trunk|no)/.test(k) ? 'bad' : 'ok'); clearTimeout(saidT); saidT = setTimeout(() => { e.className = 'lvs'; }, 2200); }
const mark = (r) => { const v = O.items.map((k) => k === 'knee' ? r.k : r.r).filter(Boolean); return v.includes('bad') ? 'bad' : v.includes('good') ? 'good' : v.length ? 'mid' : 'na'; }, MN = { good: '좋음', mid: '보통', bad: '고칠 점', na: '판정 안 함' };
function panel() { $('#lvN').textContent = st.L.length; const r = st.L.at(-1); $('#lvD').innerHTML = st.L.slice(-10).map((x) => `<i class="${mark(x)}" title="${MN[mark(x)]}"></i>`).join(''); $('#lvK').textContent = r ? [r.kb && O.items.includes('knee') ? `무릎 ${r.kb}도` : '', r.tr != null && O.items.includes('trunk') && r.side === 'FH' ? `몸통 회전 ${r.tr}도` : ''].filter(Boolean).join(', ') || '이번 스윙은 판정하지 않았습니다' : ''; }
const seg = (id, v, l) => `<div class="seg" id="${id}">${l.map(([k, n]) => `<button data-v="${k}" class="${k === v ? 'on' : ''}" aria-pressed="${k === v}">${n}</button>`).join('')}</div>`;
const save = () => X.LS.set('liveOpt', O);
function setup() {
  st = null; const old = X.LS.get('live', []);
  $('#lvB').innerHTML = `<h2>무엇을 봐 줄까요?</h2><div class="chips" id="lvI">${Object.entries(NAME).map(([k, n]) => `<button data-v="${k}" class="${O.items.includes(k) ? 'on' : ''}" aria-pressed="${O.items.includes(k)}">${n}</button>`).join('')}</div><p class="hint">한 번에 한 가지만 말합니다. 몸통 회전은 포핸드만 봅니다.</p>
    <h2>라켓 든 손</h2>${seg('lvH', O.hand, [['R', '오른손'], ['L', '왼손']])}
    <h2>언제 말할까요?</h2>${seg('lvW', O.how, [['fix', '고칠 때만'], ['each', '스윙마다'], ['ten', '열 번마다']])}<p class="hint" id="lvWh"></p>
    <details class="sec"><summary>${icon('wrench')}세부 조절</summary><div>
      <h3>카메라</h3>${seg('lvC', O.cam, [['user', '앞(화면 보며)'], ['environment', '뒤']])}
      <h3>무릎 기준</h3>${seg('lvL', O.level, [['base', `기본 ${LEVELS.knee.base.good}도 이하`], ['low', `더 낮게 ${LEVELS.knee.low.good}도 이하`]])}
      <h3>목소리</h3>${seg('lvV', O.voice, [['M1', '남자'], ['F1', '여자']])}
      <h3>연습 중 화면</h3>${seg('lvDk', O.dark ? '1' : '0', [['0', '내 모습 보기'], ['1', '어둡게(덜 뜨거움)']])}
      <h3>계산 방식</h3>${seg('lvP', O.cpu ? '1' : '0', [['0', '그래픽(기본)'], ['1', 'CPU']])}<p class="hint">뼈대가 안 나오거나 멈추면 CPU로 바꿔 보세요.</p></div></details>
    <details class="sec" ${old.length ? '' : 'open'}><summary>${icon('camera')}휴대폰 놓는 자리</summary><div><ul class="tips"><li>삼각대에 세우고, 머리부터 발까지 보이게 2~4m 떨어뜨립니다.</li><li>탁구대가 다리를 가리지 않는 옆이나 뒤쪽에 둡니다. 다리가 가리면 무릎은 판정하지 않습니다.</li><li>화면에 한 사람만 크게 나오게 합니다.</li><li>탁구장이 시끄러우면 음량을 끝까지 올리거나 블루투스 이어폰을 쓰세요.</li></ul></div></details>
    ${old.length ? `<h2>지난 연습</h2>${old.slice(-5).reverse().map((r) => `<p class="lvr"><span>${r.d}</span><b>${r.n}번 스윙</b><span>${sum(r)}</span></p>`).join('')}` : ''}
    <p class="hint lock">${icon('lock-keyhole')}카메라 화면은 이 휴대폰 안에서만 계산하고, 저장하거나 보내지 않습니다. 목소리는 AI로 만든 음성입니다.</p>
    <div class="dock"><button class="big" id="lvGo">${cam ? '연습 시작' : '카메라 켜기'}</button></div>`;
  how(); $('.lvw').classList.remove('dark'); box.classList.remove('run'); if (!cam) tell('처음 한 번 관절 모델 약 25MB를 받습니다. 와이파이에서 켜 주세요.');
  const tap = (id, f) => { $(id).onclick = (e) => { const v = e.target.closest('button')?.dataset.v; if (v == null) return; f(v); save(); if (id !== '#lvI') $(id).querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); }); }; };
  tap('#lvI', (v) => { const a = O.items.includes(v) ? O.items.filter((x) => x !== v) : ['knee', 'trunk'].filter((x) => x === v || O.items.includes(x)); if (!a.length) return X.toast('하나는 골라 주세요.'); O.items = a; $('#lvI').querySelectorAll('button').forEach((b) => { const on = a.includes(b.dataset.v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); });
  tap('#lvH', (v) => { O.hand = v; }); tap('#lvW', (v) => { O.how = v; how(); }); tap('#lvL', (v) => { O.level = v; }); tap('#lvDk', (v) => { O.dark = +v; });
  tap('#lvC', (v) => { O.cam = v; if (cam) camera().catch((e) => tell(e.message)); }); tap('#lvV', async (v) => { O.voice = v; unlock(); try { await voice(v); hush(); say(['good_2']); } catch (e) { X.toast(e.message); } });
  tap('#lvP', (v) => { O.cpu = +v; if (cam) { PL = null; ready().catch((e) => tell(e.message)); } });
  $('#lvGo').onclick = go;
}
const how = () => { $('#lvWh').textContent = { fix: '기준에서 벗어난 스윙에만 말하고, 고치면 한 번 칭찬합니다. 연습 흐름이 덜 끊깁니다.', each: '좋은 스윙과 고칠 스윙을 모두 바로 말합니다.', ten: '열 번마다 몇 번 좋았는지 말합니다.' }[O.how]; };
async function go() {
  const b = $('#lvGo'), me = X.token; unlock(); b.disabled = true;
  try {
    if (!cam) { b.textContent = '준비하는 중'; await camera(); if (me !== X.token) return stop(); const v = voice(O.voice); v.catch(() => {}); await ready(); await v; if (me !== X.token) return stop(); S.body = S.legs = 0; next(frame); b.textContent = '연습 시작'; box.querySelector('.lvw').scrollIntoView({ block: 'start' }); }
    else { await ready(); await voice(O.voice); if (me === X.token) start(); }
  } catch (e) { console.error(e); if (me === X.token) { stop(); b.textContent = '카메라 켜기'; tell(e.message || String(e)); $('#lvG').className = 'lvg bad'; } } finally { b.disabled = false; }
}
function start() {
  st = { t0: performance.now(), on: 0, F: new Swings({ hand: O.hand }), C: new Cues({ items: O.items, how: O.how }), L: [], lat: [], blind: 0, told: 0 }; S.quick = S.seen = st.t0; S.fps = 0; box.classList.add('run'); $('.lvw').classList.toggle('dark', !!O.dark); $('#lvG').textContent = '';
  $('#lvB').innerHTML = `<div class="lvp"><b id="lvN">0</b><span>번 스윙</span><div id="lvD" aria-label="최근 스윙 열 번"></div></div><p class="hint" id="lvK">화면 안에 서면 ‘준비됐어요’라고 말합니다.</p><button class="wide" id="lvE">연습 끝내기</button>`; $('#lvE').onclick = finish; X.top();
}
const pc = (a, b) => b ? Math.round(100 * a / b) : null;
const sum = (r) => [r.kn ? `무릎 좋음 ${pc(r.kg, r.kn)}%` : '', r.tn ? `몸통 좋음 ${pc(r.tg, r.tn)}%` : ''].filter(Boolean).join(', ') || '판정 없음';
function finish() {
  const s = st, L = s.L; hush(); if (L.length) say(['end']); st = null; box.classList.remove('run'); $('.lvw').classList.remove('dark'); loop++; cam?.getTracks().forEach((t) => t.stop()); cam = null; V.srcObject = null; wake?.release?.().catch?.(() => {}); wake = null; G.clearRect(0, 0, C.width, C.height); PL?.close(); PL = null; loading = null; want = '';
  const cnt = (k, v) => L.filter((r) => r[k] === v).length, has = (k, i) => O.items.includes(i) ? L.filter((r) => r[k]).length : 0, med = (a) => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : null, d = new Date(), z = (v) => String(v).padStart(2, '0'), H = X.LS.get('live', []), old = H.at(-1);
  const r = { d: `${d.getMonth() + 1}월 ${d.getDate()}일 ${z(d.getHours())}:${z(d.getMinutes())}`, n: L.length, kn: has('k', 'knee'), kg: cnt('k', 'good'), kb: cnt('k', 'bad'), tn: has('r', 'trunk'), tg: cnt('r', 'good'), tb: cnt('r', 'bad'), km: med(L.map((x) => x.kb).filter(Boolean)), lat: med(s.lat), fps: Math.round(S.fps || 0), ms: Math.round(S.ms), kind, lv: O.level }; X.dbg.last = r; X.dbg.rows = L; if (L.length) X.LS.set('live', [...H, r].slice(-30));
  const K = LEVELS.knee[O.level], tip = !L.length ? '스윙을 찾지 못했습니다. 라켓 든 손을 맞게 골랐는지, 팔과 몸이 화면에 다 보였는지 확인해 주세요.' : r.kb > 0.3 * r.kn && r.kn ? '다음에는 준비 자세부터 무릎을 낮추고 시작해 보세요.' : r.tb > 0.3 * r.tn && r.tn ? '다음에는 골반을 먼저 돌리고 팔은 나중에 내보내 보세요.' : r.kn + r.tn > 0 && r.kn + r.tn < 5 ? '판정한 스윙이 아직 적습니다. 열 번 넘게 쳐 보면 더 믿을 만합니다.' : r.kn || r.tn ? (r.kg + r.tg > 0.6 * (r.kn + r.tn) ? '좋은 자세가 많았습니다. 지금 느낌을 유지하세요.' : '크게 벗어난 스윙은 많지 않습니다. 조금만 더 확실하게 해 보세요.') : '몸이 가려져 판정한 스윙이 없습니다. 휴대폰을 옆이나 뒤로 옮겨 보세요.';
  const kp = [[r.n, '스윙'], ...(O.items.includes('knee') ? [[r.kn ? pc(r.kg, r.kn) + '%' : '–', '무릎 좋음']] : []), ...(O.items.includes('trunk') ? [[r.tn ? pc(r.tg, r.tn) + '%' : '–', '몸통 좋음']] : [])], pts = L.map((x, i) => [i, x.kb, x.k]).filter((x) => x[1]), n = Math.max(1, L.length - 1), y = (v) => 10 + (185 - Math.max(85, Math.min(185, v))) * 1.1;
  const cmp = old && old.lv === r.lv && old.kn >= 5 && r.kn >= 5 ? `지난번보다 무릎 좋음이 ${pc(r.kg, r.kn) - pc(old.kg, old.kn) >= 0 ? '늘었' : '줄었'}습니다(${pc(old.kg, old.kn)}% → ${pc(r.kg, r.kn)}%).` : '';
  $('#lvG').textContent = ''; $('.lvw').hidden = true;
  $('#lvB').innerHTML = `<h2>연습 결과</h2><div class="kp">${kp.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div><p>${tip}${cmp ? ' ' + cmp : ''}</p>
    ${pts.length > 1 && O.items.includes('knee') ? `<h2>스윙마다 무릎 각도</h2><svg class="lvc" viewBox="0 0 360 140" role="img" aria-label="스윙 순서대로 본 무릎 각도. 낮을수록 많이 굽힌 것"><rect x="34" y="${y(K.good)}" width="320" height="${130 - y(K.good)}" fill="rgba(49,208,160,.14)"/><path d="M34 ${y(K.good)}H354" stroke="#31d0a0" stroke-dasharray="4 4"/><text x="0" y="${y(K.good) + 4}">${K.good}도</text><text x="0" y="${y(180) + 4}">180도</text>${pts.map(([i, v, k]) => `<circle cx="${40 + 308 * i / n}" cy="${y(v)}" r="4.5" fill="${{ good: '#31d0a0', bad: '#ff5d6c', mid: '#ffd166' }[k] || '#9fb0d0'}"/>`).join('')}</svg><p class="hint">초록 띠 안이면 충분히 굽힌 스윙입니다. 180도는 무릎을 다 편 상태입니다.</p>` : ''}
    ${r.kn < r.n && r.n && O.items.includes('knee') ? `<p class="hint">${r.n - r.kn}번은 다리가 가려져 무릎을 판정하지 않았습니다.</p>` : ''}
    <p class="hint">${r.lat ? `스윙 뒤 약 ${(r.lat / 1000).toFixed(1)}초에 말했습니다. ` : ''}초당 ${r.fps}장을 계산했습니다. 카메라 한 대로 어림한 값이라 실제 각도와 다를 수 있습니다.</p>
    <div class="acts"><button class="big" id="lvA">다시 연습하기</button><button class="wide" id="lvX">홈으로</button></div>`;
  $('#lvA').onclick = () => { $('.lvw').hidden = false; setup(); X.top(); }; $('#lvX').onclick = X.home; X.top(); X.count?.(box.querySelectorAll('.kp b'));
}
function stop() { loop++; st = null; hush(); cam?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); cam = null; if (V) V.srcObject = null; wake?.release?.().catch?.(() => {}); wake = null; PL?.close(); PL = null; loading = null; want = ''; }
document.addEventListener('visibilitychange', async () => { if (document.hidden || !cam) return; try { ctx?.resume?.().catch(() => {}); if (cam.getVideoTracks()[0].readyState === 'ended') await camera(); else { await V.play(); wake = await navigator.wakeLock?.request('screen'); } } catch (e) { console.warn(e); } }); // 다른 앱에 다녀오면 다시 이어 간다

/** 화면 열기. x = { box, LS, toast, home, top, count } */
export function open(x) {
  X = { ...x, token: (X?.token || 0) + 1, dbg: { said: [], S } }; box = x.box; const who = x.LS.get('people', []).find((q) => q.name === x.LS.get('lastp')); O = { items: ['knee'], hand: who?.hand === '왼손' ? 'L' : 'R', how: 'fix', cam: 'user', level: 'base', voice: 'M1', dark: 0, cpu: 0, ...x.LS.get('liveOpt', {}) };
  box.innerHTML = '<div class="stage lvw"><video id="lvV0" playsinline muted autoplay></video><canvas id="lvO"></canvas><p class="lvg" id="lvG" role="status"></p><p class="lvs" id="lvS" aria-hidden="true"></p></div><div id="lvB"></div>';
  V = $('#lvV0'); C = $('#lvO'); G = C.getContext('2d'); small = document.createElement('canvas'); sx = small.getContext('2d'); setup(); window.__live = X.dbg;
}
export function close() { if (!X) return; X.token++; stop(); if (box) box.innerHTML = ''; }
/** 연습 중이면 뒤로 가기는 먼저 결과를 보여 준다 */
export const back = () => { if (st) { finish(); return true; } return false; };
