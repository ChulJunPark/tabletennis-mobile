// 스윙 비교(휴대폰 탁구·골프 레슨 공통): 이미 분석해 둔 내 스윙 두 개를 치는 순간과 몸 크기에 맞춰 겹친다.
// 맞춤 값·각도 경고·수치·궤적은 PC와 같은 파이썬(sportcore/swingcmp.py)이 폰 안에서 계산하고, 여기서는 고르기와 그리기만 한다.
const CO = { a: '#40d0ff', b: '#ffde4d' }, LEG = new Set([13, 14, 15, 16, 17, 19, 20, 22]); // 색은 PC 화면·비교 영상과 같다
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FONT = '-apple-system,"Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif';
const unit = (u) => (!u ? '' : ['도', '배', ':1', '초', '장면'].includes(u) ? u : ' ' + u);
const num = (v, u) => { const s = v.toFixed(['배', '', 'm', '초'].includes(u) ? 2 : ['m/s', ':1', 'cm'].includes(u) ? 1 : 0); return (s.includes('.') ? s.replace(/\.?0+$/, '') : s).replace(/^-0$/, '0') + unit(u); };
const mmss = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const CSS = `
.cx{--i:var(--ink,var(--text));--m:var(--mut,var(--muted));--p:var(--s1,var(--card));--b2:#2f6bff;container-type:inline-size;padding-bottom:12px}
.cx [hidden]{display:none!important}.cx button{border:0;min-height:44px}
.cx .cxslots{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 10px}
.cx .cxslot{display:grid;grid-template-columns:14px 1fr;gap:2px 9px;align-items:center;text-align:left;padding:11px 14px;border-radius:18px;background:var(--p);box-shadow:inset 0 0 0 1px var(--line2);min-height:66px}
.cx .cxslot i{width:14px;height:14px;border-radius:50%}.cx .cxslot b{font-size:16px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cx .cxslot small{grid-column:1/-1;font-size:13px;line-height:1.35;font-weight:500;color:var(--m)}
.cx .cxsug{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 0 4px}.cx .cxsug::-webkit-scrollbar{display:none}
.cx .cxsug button,.cx .cxparts button{flex:none;min-height:40px;border-radius:999px;background:var(--p);color:var(--m);padding:6px 15px;font-size:15px;box-shadow:inset 0 0 0 1px var(--line2)}.cx .cxparts button.on{background:rgba(47,107,255,.24);color:#e4ecff;box-shadow:inset 0 0 0 1.5px var(--b2)}
.cx .cxstage{position:relative;margin:0 -8px;border-radius:18px;overflow:hidden;background:#0a1020}.cx canvas{display:block;width:100%;height:clamp(300px,54vh,620px);touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.cx .cxat{position:absolute;right:10px;bottom:10px;color:#fff;background:rgba(10,14,24,.72);border-radius:8px;padding:3px 10px;font-size:13.5px;font-variant-numeric:tabular-nums;pointer-events:none}
.cx .cxctl{display:grid;grid-template-columns:52px 1fr;gap:10px;align-items:center;margin-top:10px}.cx .cxplay{width:52px;height:52px;padding:0;border-radius:50%;background:var(--b2);color:#fff;display:grid;place-items:center}.cx .cxplay svg{width:24px;height:24px;fill:currentColor}
.cx input[type=range]{width:100%;height:34px;margin:0;padding:0;accent-color:#6fa0ff}
.cx .cxmarks{position:relative;height:36px;margin:0 8px 0 70px}.cx .cxmarks button{position:absolute;transform:translateX(-50%);background:none;min-height:36px;padding:4px 7px;font-size:13.5px;font-weight:600;color:var(--m);white-space:nowrap}.cx .cxmarks button.on{color:var(--i);font-weight:800;text-decoration:underline;text-decoration-color:#6fa0ff;text-decoration-thickness:3px;text-underline-offset:6px}
.cx .cxseg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:2px;background:#040c1d;border-radius:14px;padding:4px;margin:8px 0;box-shadow:inset 0 0 0 1px var(--line)}.cx .cxseg button{background:none;min-height:42px;border-radius:10px;padding:6px 4px;color:var(--m);font-size:15px;font-weight:600}.cx .cxseg button.on{background:var(--b2);color:#fff}
.cx .cxparts{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.cx .cxwarn{padding:12px 15px;border-radius:14px;margin:0 0 10px;font-size:15px;line-height:1.5;background:rgba(255,209,102,.16)}.cx .cxwarn.bad{background:rgba(255,93,108,.2)}
.cx .cxgap{margin:12px 2px;font-size:16px;line-height:1.55}.cx h3{font-size:19px;margin:22px 0 4px}.cx .cxnote{color:var(--m);font-size:14px;line-height:1.5;margin:8px 2px}
.cx .cxrow{padding:12px 0;border-top:1px solid var(--line)}.cx .cxrow:first-child{border-top:0}.cx .cxrow span{display:block;font-size:14px;color:var(--m)}.cx .cxrow b{font:700 27px/1.25 var(--num);font-variant-numeric:tabular-nums}.cx .cxrow em{font-style:normal;color:var(--m);margin:0 9px}.cx .cxrow strong{float:right;font-size:13.5px;margin-top:10px}.cx .cxrow .better{color:var(--ok)}.cx .cxrow .worse{color:#ff8d98}
.cx details summary{min-height:44px;padding:10px 0;color:#9dbcff;font-weight:600;cursor:pointer}
.cx .cxsave{width:100%;min-height:58px;margin:18px 0 4px;border-radius:18px;background:var(--accent-big,#ff9a2e);color:#1a0f00;font-size:18px;font-weight:800}.cx .cxsave:disabled{background:var(--p);color:var(--m);opacity:1}
.cx .cxempty{margin:26px 4px;font-size:16px;line-height:1.6}.cx .cxlight{min-height:44px;background:none;color:var(--m);font-weight:600;text-decoration:underline;text-underline-offset:4px;padding:8px 4px}
.cxl{display:grid;gap:8px;margin:10px 0}.cxl button{display:grid;grid-template-columns:1fr auto;gap:2px 12px;text-align:left;align-items:center;min-height:56px;padding:10px 15px;border-radius:14px;border:0;background:rgba(255,255,255,.07)}.cxl button.on{background:#2f6bff}.cxl b{font-size:16px}.cxl small{grid-column:1;font-size:13.5px;opacity:.75;font-weight:500}.cxl i{font-style:normal;font-size:14px;opacity:.85;grid-row:1/3;grid-column:2}.cxl h4{margin:14px 0 0;font-size:15px}
.cxhd{display:flex;gap:8px;align-items:center;margin-bottom:6px}.cxhd h2{flex:1;margin:0;font-size:20px}.cxhd button{flex:none;width:auto!important;margin:0!important;min-height:42px;padding:6px 14px;font-size:15px}
@container (min-width:640px){.cx .cxw{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(270px,1fr);gap:0 18px;align-items:start;grid-template-rows:auto auto auto auto 1fr}.cx .cxw>*{grid-column:2}.cx .cxw>.cxempty{grid-column:1;grid-row:1/-1}.cx .cxmain:not([hidden]){display:contents}.cx .cxl0{grid-column:1;grid-row:1/-1;position:sticky;top:58px}.cx .cxr{grid-column:2}.cx .cxstage{margin:0}.cx canvas{height:clamp(190px,calc(var(--vh,100dvh) - 172px),640px)}}}`;

/** box 안에 화면을 만든다.
 *  src: { sport, people(), list(person) → {sessions, suggest}, pair(a, b, flip), reel(swing) → {rect, n, blob(i)} | null, need(글) }
 *  ui: { toast, sheet(html, bind), closeSheet, share(blob, name), still() } */
export function mount(box, src, ui) {
  if (!document.getElementById('cxcss')) { const s = document.createElement('style'); s.id = 'cxcss'; s.textContent = CSS; document.head.append(s); }
  const golf = src.sport === 'golf', PARTS = [['body', '몸·팔'], ['legs', '다리'], ['tool', golf ? '클럽' : '라켓'], ['trail', golf ? '클럽 궤적' : '라켓 궤적']];
  const C = { people: [], person: '', list: [], sug: [], pick: { a: '', b: '' }, names: ['이전', '최근'], d: null, x: 0, play: false, rate: 0.25, sync: 'impact', mode: 'line', flip: false, parts: new Set(['body', 'legs', 'tool', 'trail']), seq: 0, reel: {}, busy: false, dead: false };
  const seg = (k, label, L, on) => `<div class="cxseg" data-g="${k}" role="group" aria-label="${label}">${L.map(([v, n]) => `<button data-v="${v}" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}">${n}</button>`).join('')}</div>`;
  box.innerHTML = `<div class="cx"><div class="cxw"><p class="cxnote" data-e="who" hidden></p><div class="cxsug" data-e="sug"></div><div class="cxslots" data-e="slots" hidden></div><p class="cxempty" data-e="empty" role="status"></p>
    <div class="cxmain" data-e="main" hidden><div class="cxl0"><div class="cxwarn" data-e="warn" role="status" hidden></div>
      <div class="cxstage"><canvas tabindex="0" role="img" aria-label="겹쳐 본 두 스윙. 누르면 재생, 옆으로 밀면 앞뒤로 움직입니다"></canvas><span class="cxat" data-e="at"></span></div>
      <div class="cxctl"><button class="cxplay" data-e="play" aria-label="재생"></button><input type="range" data-e="seek" min="0" max="1000" value="0" aria-label="시각"></div><div class="cxmarks" data-e="marks"></div></div>
      <div class="cxr">${seg('mode', '보는 방식', [['line', '선만'], ['over', '영상 위에'], ['side', '나란히']], 'line')}${seg('rate', '빠르기', [['1', '1배'], ['0.5', '0.5'], ['0.25', '0.25'], ['0.1', '0.1']], '0.25')}${seg('sync', '시간 맞추기', [['impact', '치는 순간에 맞춤'], ['phase', '단계마다 맞춤']], 'impact')}
      <p class="cxgap" data-e="gap"></p><p class="cxnote" data-e="film" hidden></p>
      <div class="cxparts" data-e="parts">${PARTS.map(([k, n]) => `<button data-p="${k}" class="on" aria-pressed="true">${n}</button>`).join('')}<button data-p="flip" aria-pressed="false">좌우 뒤집기</button></div>
      <h3>달라진 점</h3><div data-e="rows"></div><div data-e="notes"></div>
      <button class="cxsave" data-e="save">비교 영상 저장</button><p class="cxnote">지금 고른 보는 방식 그대로 세로 영상이 됩니다. 남이 찍은 영상이면 '선만'으로 저장하세요.</p></div></div></div></div>`;
  const E = {}; box.querySelectorAll('[data-e]').forEach((e) => { E[e.dataset.e] = e; }); const cv = box.querySelector('canvas'), g = cv.getContext('2d');
  const ICON = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>', stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>' };
  const setPlay = (on) => { C.play = on; E.play.innerHTML = on ? ICON.stop : ICON.play; E.play.setAttribute('aria-label', on ? '멈춤' : '재생'); }; setPlay(false);
  const setSeg = (k, v) => box.querySelectorAll(`[data-g=${k}] button`).forEach((b) => { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });

  /* ---------- 고르기 ---------- */
  const find = (id) => { for (const s of C.list) { const w = s.swings.find((x) => x.id === id); if (w) return [s, w]; } return [null, null]; };
  const day = (s) => (s.date || '').slice(5).replace('-', '/');
  const about = (w) => [mmss(w.t), w.speed ? w.speed.toFixed(1) + 'm/s' : '', w.tempo ? '템포 ' + w.tempo : '', w.bad ? `고칠 점 ${w.bad}` : ''].filter(Boolean).join(' · ');
  function names() { const [sa] = find(C.pick.a), [sb] = find(C.pick.b), g = C.sug.find((q) => q.names && (q.a === C.pick.a && q.b === C.pick.b || q.a === C.pick.b && q.b === C.pick.a)); if (!sa || !sb) return ['A', 'B']; if (g) return g.a === C.pick.a ? g.names : [g.names[1], g.names[0]]; return sa.date === sb.date ? ['A', 'B'] : sa.date < sb.date ? ['이전', '최근'] : ['최근', '이전']; }
  function slots() { C.names = names(); E.slots.hidden = false; E.slots.innerHTML = ['a', 'b'].map((k, i) => { const [s, w] = find(C.pick[k]); return `<button class="cxslot" data-k="${k}" aria-label="${C.names[i]} 스윙 바꾸기"><i style="background:${CO[k]}"></i><b>${C.names[i]}</b><small>${s ? `${esc(day(s))} ${esc(w.kind)} ${w.n}번` : '스윙 고르기'}</small></button>`; }).join(''); }
  E.slots.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b && !C.busy) choose(b.dataset.k); };
  function choose(k) { // 기록 → 스윙 두 단계로 고른다
    const [cs] = find(C.pick[k]), nm = C.names[k === 'a' ? 0 : 1], ses = () => ui.sheet(`<div class="cxhd"><h2>${esc(nm)} 스윙: 어느 기록인가요?</h2></div><div class="cxl">${C.list.slice().reverse().map((s) => `<button data-s="${esc(s.id)}" class="${cs === s ? 'on' : ''}"><b>${esc(s.title)}</b><small>${esc(s.date)}</small><i>${s.swings.length}스윙</i></button>`).join('')}</div>`, (c) => { c.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => sw(C.list.find((s) => s.id === b.dataset.s)); }); });
    const sw = (s) => { const G = {}; s.swings.forEach((w) => (G[w.kind] ||= []).push(w)); ui.sheet(`<div class="cxhd"><h2>${esc(day(s))} ${esc(s.title)}</h2>${C.list.length > 1 ? '<button data-back="1">다른 기록</button>' : ''}</div><div class="cxl">${Object.entries(G).sort((a, b) => b[1].length - a[1].length).map(([n, L]) => `<h4>${esc(n)}</h4>` + L.map((w) => `<button data-w="${esc(w.id)}" class="${C.pick[k] === w.id ? 'on' : ''}"><b>${w.n}번 스윙</b><small>${about(w)}</small>${w.film ? '<i>장면 있음</i>' : ''}</button>`).join('')).join('')}</div>`, (c) => { const b = c.querySelector('[data-back]'); if (b) b.onclick = ses; c.querySelectorAll('[data-w]').forEach((q) => { q.onclick = () => { ui.closeSheet(); C.pick[k] = q.dataset.w; load(); }; }); c.querySelector('.on')?.scrollIntoView?.({ block: 'center' }); }); };
    cs ? sw(cs) : ses();
  }
  const blank = (m) => { C.d = null; setPlay(false); E.main.hidden = true; E.empty.hidden = !m; E.empty.textContent = m || ''; };
  async function open(pick) {
    blank('스윙을 모으는 중입니다.'); E.slots.hidden = true; E.sug.innerHTML = ''; const seq = ++C.seq; setMode('line');
    try { C.people = await src.people(); if (seq !== C.seq) return; if (!C.people.some((p) => p.id === C.person)) C.person = pick?.person ?? C.people[0]?.id ?? ''; if (pick?.person != null) C.person = pick.person;
      const w = C.people.find((p) => p.id === C.person); E.who.hidden = C.people.length < 2; if (w) E.who.innerHTML = `${esc(w.name)}의 스윙 <button class="cxlight">다른 사람 보기</button>`; const q = E.who.querySelector('button'); if (q) q.onclick = () => ui.sheet(`<h2>누구의 스윙을 볼까요?</h2><div class="cxl">${C.people.map((p, i) => `<button data-i="${i}" class="${p.id === C.person ? 'on' : ''}"><b>${esc(p.name)}</b><i>${p.n}스윙</i></button>`).join('')}</div>`, (c) => { c.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { ui.closeSheet(); C.pick = { a: '', b: '' }; open({ person: C.people[+b.dataset.i].id }); }; }); });
      if (!C.people.length) return blank(src.need(0)); const r = await src.list(C.person); if (seq !== C.seq) return; C.list = r.sessions; C.sug = r.suggest || [];
    } catch (e) { if (seq === C.seq) blank(e.message); return; }
    const all = C.list.flatMap((s) => s.swings); if (!all.length) return blank(src.need(0));
    E.sug.innerHTML = C.sug.map((q, i) => `<button data-i="${i}">${esc(!q.names && find(q.a)[0]?.date === find(q.b)[0]?.date ? '앞 기록과 뒤 기록' : q.name)}</button>`).join('') + (all.length > 1 ? '<button data-i="swap">서로 바꾸기</button>' : '');
    if (pick?.b && find(pick.b)[0]) { C.pick.b = pick.b; C.pick.a = pick.a || C.sug.find((q) => q.b === pick.b)?.a || mate(pick.b); } else if (!find(C.pick.a)[0] || !find(C.pick.b)[0]) { const q = C.sug[0]; C.pick = q ? { a: q.a, b: q.b } : { a: '', b: '' }; }
    if (!C.pick.a || !C.pick.b) { slots(); C.pick.b ||= all.at(-1).id; slots(); return blank(src.need(1)); }
    await load();
  }
  /** 고른 스윙과 견줄 짝: 같은 종류의 더 예전 기록, 없으면 같은 기록 안 */
  const mate = (id) => { const [s, w] = find(id); if (!w) return ''; for (const o of [...C.list.filter((x) => x !== s && x.date <= s.date).reverse(), s, ...C.list]) { const L = o.swings.filter((x) => x.kind === w.kind && x.id !== id); if (L.length) return L[L.length >> 1].id; } return ''; };
  E.sug.onclick = (e) => { const i = e.target.dataset?.i; if (i == null || C.busy) return; if (i === 'swap') C.pick = { a: C.pick.b, b: C.pick.a }; else C.pick = { a: C.sug[+i].a, b: C.sug[+i].b }; load(); };
  async function load(keep) {
    const { a, b } = C.pick; slots(); if (!a || !b) return blank(src.need(1)); if (a === b) return blank('두 칸에 같은 스윙을 골랐습니다. 위 칸을 눌러 한쪽을 바꿔 주세요.'); if (!keep) C.flip = false; const seq = ++C.seq, x = C.x; if (!C.d) blank('두 스윙을 맞추는 중입니다.'); setPlay(false);
    let d; try { d = await src.pair(a, b, C.flip); } catch (e) { if (seq === C.seq) blank(e.message); return; } if (seq !== C.seq || C.dead) return;
    ['a', 'b'].forEach((k) => { const w = d[k], t0 = w.t[w.ev.impact]; w.r = w.t.map((t) => t - t0); w.pr = w.path.map((p) => p[0] - t0); }); d.es = d.events.filter((e) => e.id in d.a.ev && e.id in d.b.ev); C.d = d;
    E.empty.hidden = true; E.main.hidden = false; E.warn.hidden = d.level === 'ok'; E.warn.className = 'cxwarn ' + d.level; E.warn.textContent = d.why; E.notes.innerHTML = d.notes.concat(golf ? [] : ['라켓 끝은 팔이 뻗은 방향으로 어림한 자리입니다.']).map((n) => `<p class="cxnote">${esc(n)}</p>`).join('');
    const fb = E.parts.querySelector('[data-p=flip]'); fb.classList.toggle('on', C.flip); fb.setAttribute('aria-pressed', C.flip); rows(); marks(); seekTo(keep ? x : 0); reels();
  }

  /* ---------- 달라진 점 ---------- */
  function rows() {
    const one = (r) => `<div class="cxrow">${r.v === 'better' || r.v === 'worse' ? `<strong class="${r.v}">${r.v === 'better' ? '기준에 가까워짐' : '기준에서 멀어짐'}</strong>` : ''}<span>${esc(r.name)}</span><b>${esc(num(r.a, r.unit))}</b><em>→</em><b>${esc(num(r.b, r.unit))}</b></div>`, ch = C.d.rows.filter((r) => r.v !== 'same'), sm = C.d.rows.filter((r) => r.v === 'same');
    E.rows.innerHTML = (ch.length ? ch.slice(0, 4).map(one).join('') : '<p class="cxnote">잰 수치는 두 스윙이 거의 같습니다.</p>') + (ch.length > 4 || sm.length ? `<details><summary>나머지 ${Math.max(0, ch.length - 4) + sm.length}개 보기</summary>${ch.slice(4).concat(sm).map(one).join('')}</details>` : '');
  }

  /* ---------- 시간: x = a 스윙의 치는 순간을 0으로 한 초 ---------- */
  const toB = (x) => { if (C.sync !== 'phase') return x; const d = C.d, p = [], q = []; d.es.forEach((e) => { const u = d.a.r[d.a.ev[e.id]]; if (!p.length || u > p[p.length - 1] + 1e-6) { p.push(u); q.push(d.b.r[d.b.ev[e.id]]); } }); const n = p.length - 1; if (x <= p[0]) return q[0] + x - p[0]; if (x >= p[n]) return q[n] + x - p[n]; let i = 0; while (x > p[i + 1]) i++; return q[i] + (q[i + 1] - q[i]) * (x - p[i]) / (p[i + 1] - p[i]); };
  const range = () => { const { a, b, es } = C.d, f = es[0].id, l = es[es.length - 1].id; let x0 = a.r[a.ev[f]] - .15, x1 = a.r[a.ev[l]] + .3; if (C.sync !== 'phase') { x0 = Math.min(x0, b.r[b.ev[f]] - .15); x1 = Math.max(x1, b.r[b.ev[l]] + .3); } return [Math.max(a.r[0], x0), Math.min(a.r[a.r.length - 1], x1)]; };
  function pose(w, x) {
    const r = w.r, n = r.length; let lo = 0, hi = n - 1; if (x >= r[hi]) lo = hi; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r[m] <= x) lo = m; else hi = m; } const i = lo, j = Math.min(i + 1, n - 1), u = j > i ? Math.max(0, Math.min(1, (x - r[i]) / (r[j] - r[i]))) : 0, mix = (p, q) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, Math.min(p.length > 2 ? p[2] : 1, q.length > 2 ? q[2] : 1)];
    const t = w.pr, m = t.length, k = Math.max(0, Math.min(m - 1, (x - t[0]) / (t[m - 1] - t[0]) * (m - 1))), a = Math.floor(k), b = Math.min(a + 1, m - 1), v = k - a, p = w.path;
    return { kp: w.kp[i].map((q, z) => mix(q, w.kp[j][z])), tip: [p[a][1] + (p[b][1] - p[a][1]) * v, p[a][2] + (p[b][2] - p[a][2]) * v, Math.min(w.tip[i][2], w.tip[j][2])], grip: mix(w.grip[i], w.grip[j]), i: u < .5 ? i : j };
  }

  /* ---------- 그리기(화면과 저장 영상이 같이 쓴다) ---------- */
  function bounds(w, mv) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const add = (p) => { const q = mv(p); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }; w.kp.forEach((k, i) => { k.forEach((p) => p[2] > .3 && add(p)); if (w.tip[i][2] > .15) add(w.tip[i]); add(w.grip[i]); }); return [x0, y0, x1, y1]; }
  const fitTo = (b, W, H, top) => { const h = H - top, k = Math.min(W * .9 / Math.max(1, b[2] - b[0]), h * .92 / Math.max(1, b[3] - b[1])); return [k, W / 2 - k * (b[0] + b[2]) / 2, top + h / 2 - k * (b[1] + b[3]) / 2]; };
  function man(g, w, P, tf, col, lw, x) {
    const q = P.kp.map((p) => tf(p)), ok = (i) => P.kp[i][2] > .3, S = []; C.d.edges.forEach(([i, j]) => { const leg = LEG.has(i) || LEG.has(j); if (ok(i) && ok(j) && C.parts.has(leg ? 'legs' : 'body')) S.push([q[i], q[j]]); });
    if (C.parts.has('trail')) { let L = null; for (let i = 0; i < w.pr.length && w.pr[i] < x; i++) { if (w.pr[i] < x - .4) continue; const q = w.path[i]; if (q[3] <= .2) { L = null; continue; } const p = tf([q[1], q[2]]); if (L) { g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(p[0], p[1]); g.globalAlpha = .12 + .7 * (1 - (x - w.pr[i]) / .4); g.strokeStyle = col; g.lineWidth = lw * .75; g.stroke(); } L = p; } if (L && P.tip[2] > .2) { const p = tf(P.tip); g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(p[0], p[1]); g.globalAlpha = .82; g.stroke(); } g.globalAlpha = 1; }
    if (C.parts.has('tool') && P.tip[2] > .12) S.push([tf(P.grip), tf(P.tip), P.tip[2] < .2]);
    const line = (c, z) => S.forEach(([a, b, dash]) => { g.setLineDash(dash ? [lw * 2, lw * 2] : []); g.strokeStyle = c; g.lineWidth = z; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }); line('rgba(6,10,20,.85)', lw * 1.8); line(col, lw); g.setLineDash([]);
    const hd = [0, 1, 2, 3, 4].filter(ok); if (hd.length && ok(5) && ok(6) && C.parts.has('body')) { const m = hd.reduce((s, i) => [s[0] + q[i][0] / hd.length, s[1] + q[i][1] / hd.length], [0, 0]), r = .42 * Math.hypot(m[0] - (q[5][0] + q[6][0]) / 2, m[1] - (q[5][1] + q[6][1]) / 2); g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(m[0], m[1], Math.max(4, r), 0, 7); g.stroke(); }
  }
  function photo(g, k, i, w, mir, s, ox, oy, dim, W, H) { const R = C.reel[k], im = R?.at(i); if (!im) return; const [x, y, rw, rh] = R.rect; g.save(); g.translate(ox + (mir ? s * (w.W - 1) : 0), oy); g.scale(mir ? -s : s, s); g.drawImage(im, x, y, rw, rh); g.restore(); if (dim) { g.fillStyle = 'rgba(8,12,24,.42)'; g.fillRect(0, 0, W, H); } }
  function label(g, x, y, t, col, z) { g.font = `700 ${14 * z}px ${FONT}`; const w = g.measureText(t).width + 38 * z; g.fillStyle = 'rgba(10,14,24,.78)'; g.beginPath(); g.roundRect(x, y, w, 28 * z, 8 * z); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x + 15 * z, y + 14 * z, 5 * z, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x + 27 * z, y + 15 * z); return w; }
  function paint(g, W, H, x, z = 1) {
    const d = C.d; g.fillStyle = '#0a1020'; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; const y = toB(x), A = pose(d.a, x), B = pose(d.b, y), s = d.scale, mv = (p) => [(p[0] - d.pb[0]) * s + d.pa[0], (p[1] - d.pb[1]) * s + d.pa[1]], lw = Math.max(3 * z, H / 130); d.ba ||= bounds(d.a, (p) => p); d.bb ||= bounds(d.b, mv); const top = 40 * z;
    if (C.mode === 'side') {
      const w2 = (W - 4 * z) / 2, k = Math.min(fitTo(d.ba, w2, H, top)[0], fitTo(d.bb, w2, H, top)[0]);
      [[d.a, A, d.ba, (p) => p, 0, 'a', x], [d.b, B, d.bb, mv, w2 + 4 * z, 'b', y]].forEach(([w, P, b, m, x0, key, xx], n) => { const ox = x0 + w2 / 2 - k * (b[0] + b[2]) / 2, oy = top + (H - top) / 2 - k * (b[1] + b[3]) / 2; g.save(); g.beginPath(); g.rect(x0, 0, w2, H); g.clip(); g.fillStyle = '#121b33'; g.fillRect(x0, 0, w2, H); if (key === 'a') photo(g, 'a', P.i, w, false, k, ox, oy); else photo(g, 'b', P.i, w, d.flip, k * s, ox + k * (d.pa[0] - s * d.pb[0]), oy + k * (d.pa[1] - s * d.pb[1])); man(g, w, P, (p) => { const q = m(p); return [q[0] * k + ox, q[1] * k + oy]; }, CO[key], lw * .8, xx); label(g, x0 + 10 * z, 10 * z, C.names[n], CO[key], z); g.restore(); });
    } else {
      const [k, ox, oy] = fitTo([Math.min(d.ba[0], d.bb[0]), Math.min(d.ba[1], d.bb[1]), Math.max(d.ba[2], d.bb[2]), Math.max(d.ba[3], d.bb[3])], W, H, top), tf = (p) => [p[0] * k + ox, p[1] * k + oy]; if (C.mode === 'over') photo(g, 'b', B.i, d.b, d.flip, k * s, ox + k * (d.pa[0] - s * d.pb[0]), oy + k * (d.pa[1] - s * d.pb[1]), true, W, H);
      man(g, d.a, A, tf, CO.a, lw, x); man(g, d.b, B, (p) => tf(mv(p)), CO.b, lw, y); const w = label(g, 10 * z, 10 * z, C.names[0], CO.a, z); label(g, 18 * z + w, 10 * z, C.names[1], CO.b, z);
    }
    return [A.i, B.i];
  }
  function draw() {
    if (!C.d || C.dead || !cv.clientWidth) return; const W = cv.clientWidth, H = cv.clientHeight, R = Math.min(3, devicePixelRatio || 1); if (cv.width !== Math.round(W * R) || cv.height !== Math.round(H * R)) { cv.width = Math.round(W * R); cv.height = Math.round(H * R); } g.setTransform(R, 0, 0, R, 0, 0);
    const [i, j] = paint(g, W, H, C.x); if (C.mode === 'side') C.reel.a?.want(i, C.play); if (C.mode !== 'line') C.reel.b?.want(j, C.play);
    E.at.textContent = Math.abs(C.x) < .005 ? '치는 순간' : (C.x < 0 ? '치기 ' : '친 뒤 ') + Math.abs(C.x).toFixed(2) + '초' + (C.x < 0 ? ' 전' : ''); near();
  }
  const phase = (x) => { let e = null; C.d.es.forEach((q) => { const u = Math.abs(C.d.a.r[C.d.a.ev[q.id]] - x); if (!e || u < e.u) e = { q, u }; }); return e; };
  function near() {
    const d = C.d, e = phase(C.x); E.marks.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === e.q.id && e.u < .03)); if (C.play) return; const r = d.gap[e.q.id], way = (x) => { const o = []; if (Math.abs(x.dy) >= 3) o.push(`${Math.abs(x.dy)}cm ${x.dy > 0 ? '위' : '아래'}`); if (Math.abs(x.dx) >= 3) o.push(`${Math.abs(x.dx)}cm 화면 ${x.dx > 0 ? '오른쪽' : '왼쪽'}`); return o.join(', ') || x.d + 'cm 차이'; };
    const t = d.level === 'bad' ? '' : `${e.q.name} 때 ${C.names[1]} 스윙은 ` + (r?.length ? r.map((x) => `${x.part} ${way(x)}`).join(' / ') : `${C.names[0]} 스윙과 자리가 거의 같습니다(3cm 안).`); if (E.gap.textContent !== t) E.gap.textContent = t;
  }
  function marks() {
    const [x0, x1] = range(), d = C.d, W = Math.max(180, E.marks.clientWidth), es = d.es.map((e) => ({ e, x: (d.a.r[d.a.ev[e.id]] - x0) / (x1 - x0) * W })), imp = es.find((q) => q.e.id === 'impact'); let last = -99; E.marks.innerHTML = '';
    es.forEach((q) => { const h = q.e.name.replace(/ /g, '').length * 7 + 7; if (q !== imp && (q.x - h < last || (q.x < imp.x && q.x + h > imp.x - 29))) return; last = q.x + h; E.marks.insertAdjacentHTML('beforeend', `<button data-v="${q.e.id}" style="left:${(100 * q.x / W).toFixed(2)}%">${q.e.name}</button>`); });
  }
  E.marks.onclick = (e) => { const v = e.target.dataset?.v; if (v) { setPlay(false); seekTo(C.d.a.r[C.d.a.ev[v]]); } };
  function seekTo(x) { const [x0, x1] = range(); C.x = Math.max(x0, Math.min(x1, x)); E.seek.value = Math.round(1000 * (C.x - x0) / (x1 - x0)); draw(); }
  function play() {
    if (!C.d || C.busy) return; if (C.play) { setPlay(false); return near(); } const [x0, x1] = range(); if (C.x >= x1 - .01) seekTo(x0); setPlay(true); let t0 = performance.now(), wait = 0; const me = ++play.id;
    const f = (t) => { if (me !== play.id || !C.play || !C.d || C.dead || !cv.isConnected || !cv.clientWidth) { if (me === play.id) setPlay(false); return; } const dt = Math.min(.1, Math.max(0, (t - t0) / 1000)); t0 = t; const [a, b] = range(); if (C.x >= b - 1e-6) { wait += dt; if (wait > .6) { wait = 0; seekTo(a); } } else seekTo(C.x + dt * C.rate); requestAnimationFrame(f); }; requestAnimationFrame(f);
  } play.id = 0;
  E.play.onclick = play; E.seek.oninput = () => { setPlay(false); const [x0, x1] = range(); C.x = x0 + (x1 - x0) * E.seek.value / 1000; draw(); };
  // 화면을 옆으로 밀면 시간이 따라오고, 가볍게 누르면 재생한다
  let P0 = null; const along = (e) => document.documentElement.classList.contains('turned') ? e.clientY : e.clientX;
  cv.onpointerdown = (e) => { if (C.d && e.isPrimary) P0 = { p: along(e), x: C.x, id: e.pointerId, on: false }; };
  cv.onpointermove = (e) => { if (!P0 || e.pointerId !== P0.id) return; const m = along(e) - P0.p; if (!P0.on) { if (Math.abs(m) < 8) return; P0.on = true; setPlay(false); try { cv.setPointerCapture(e.pointerId); } catch {} } const [a, b] = range(); seekTo(P0.x + m / cv.clientWidth * (b - a)); };
  cv.onpointerup = (e) => { const q = P0; P0 = null; if (q && !q.on && e.pointerId === q.id) play(); }; cv.onpointercancel = () => { P0 = null; };
  cv.onkeydown = (e) => { if (!C.d) return; const st = 1 / C.d.a.fps; if (e.key === ' ' || e.key === 'Enter') play(); else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setPlay(false); seekTo(C.x + (e.key === 'ArrowLeft' ? -st : st)); } else return; e.preventDefault(); };
  function setMode(m) { C.mode = m; setSeg('mode', m); }
  box.querySelectorAll('.cxseg').forEach((s) => { s.onclick = (e) => { const v = e.target.dataset?.v; if (v == null || C.busy) return; const k = s.dataset.g; if (k === 'mode') { if (v !== 'line' && !able(v)) return ui.toast(why(v)); setMode(v); draw(); return; } setSeg(k, v); if (k === 'rate') C.rate = +v; else { C.sync = v; if (C.d) { marks(); seekTo(C.x); } } }; });
  E.parts.onclick = (e) => { const p = e.target.dataset?.p; if (!p || C.busy) return; if (p === 'flip') { C.flip = !C.flip; load(true); return; } const on = !C.parts.has(p); C.parts[on ? 'add' : 'delete'](p); e.target.classList.toggle('on', on); e.target.setAttribute('aria-pressed', on); draw(); };

  /* ---------- 영상 장면: 필요할 때 풀어 최근 것만 들고 있는다(휴대폰 메모리) ---------- */
  const able = (m) => m === 'over' ? !!C.reel.b : !!(C.reel.a || C.reel.b), why = (m) => C.loading ? '장면을 꺼내는 중입니다. 잠시 뒤에 다시 눌러 주세요.' : m === 'over' ? `${C.names[1]} 스윙은 영상 장면이 남아 있지 않습니다. 장면이 있는 스윙을 고르거나 '선만'으로 보세요.` : '두 스윙 모두 영상 장면이 남아 있지 않습니다.';
  function Reel(o) {
    const M = new Map(), Q = new Set(); let last = null; const small = async (i) => { const im = await createImageBitmap(await o.blob(i)), k = Math.min(1, 1000 / Math.max(im.width, im.height)); if (k === 1) return im; const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close?.(); return c; };
    const drop = (im) => { if (im.close) im.close(); else im.width = 0; }, get = async (i) => { i = Math.max(0, Math.min(o.n - 1, i)); if (M.has(i)) return M.get(i); const im = await small(i); if (M.has(i)) { drop(im); return M.get(i); } M.set(i, im); if (M.size > 28) for (const [k, v] of M) { if (k !== i && v !== last) { M.delete(k); drop(v); break; } } return im; };
    return { rect: o.rect, get, at(i) { i = Math.max(0, Math.min(o.n - 1, i)); const im = M.get(i); if (im) { M.delete(i); M.set(i, im); last = im; } return im || last; }, want(i, on) { for (let k = i; k <= i + (on ? 8 : 1); k++) { if (k < 0 || k >= o.n || M.has(k) || Q.has(k) || Q.size > 6) continue; Q.add(k); get(k).then(() => { Q.delete(k); if (k === i && !C.play) draw(); }, () => Q.delete(k)); } }, end() { for (const v of M.values()) drop(v); M.clear(); last = null; } };
  }
  async function reels() {
    const seq = C.seq, d = C.d; C.reel.a?.end(); C.reel.b?.end(); C.reel = {}; C.loading = true; E.film.hidden = true; const got = {};
    for (const k of ['b', 'a']) { let r = null; try { r = await src.reel(d[k], (t) => { if (seq === C.seq) { E.film.hidden = false; E.film.textContent = t; } }); } catch (e) { console.warn(e); } if (seq !== C.seq || C.dead) return; if (r) got[k] = r; }
    C.loading = false; for (const k in got) C.reel[k] = Reel(got[k]); E.film.hidden = !!(C.reel.a && C.reel.b); E.film.textContent = C.reel.a || C.reel.b ? `${C.reel.a ? C.names[1] : C.names[0]} 스윙은 영상 장면이 남아 있지 않아 선으로만 보입니다.` : '두 스윙 모두 영상 장면이 남아 있지 않아 선으로 비교합니다.';
    if (C.mode !== 'line' && !able(C.mode)) setMode('line'); draw();
  }

  /* ---------- 비교 영상 저장(세로 1080×1920, 소리 없음) ---------- */
  async function film() {
    if (!C.d || C.busy) return; setPlay(false); C.busy = true; const b = E.save, d = C.d, seq = C.seq; let out = null; b.textContent = '취소'; b.onclick = () => { C.stop = true; }; C.stop = false; const said = (t) => { E.savemsg ||= b.nextElementSibling; E.savemsg.textContent = t; }, was = b.nextElementSibling.textContent; let lk = null; try { lk = await navigator.wakeLock?.request('screen'); } catch {}
    try {
      const MB = await import(new URL('./vendor/mediabunny.min.mjs', import.meta.url).href), W = 1080, H = 1920, F = 30; if (!(await MB.canEncodeVideo('avc', { width: W, height: H, bitrate: 8e6 }))) throw new Error('이 휴대폰의 브라우저가 영상 저장(H.264)을 지원하지 않습니다. iOS를 최신으로 올려 주세요.');
      const target = new MB.BufferTarget(), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { alpha: false }), s = document.createElement('canvas'), sx = s.getContext('2d', { alpha: false }), vs = new MB.CanvasSource(c, { codec: 'avc', bitrate: 8e6, keyFrameInterval: 2 }); out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target }); out.addVideoTrack(vs, { frameRate: F }); await out.start(); s.width = W; s.height = 1240;
      const [x0, x1] = range(), slow = Math.min(.5, C.rate), T = [], hold = (v, t, n) => { for (let i = 0; i < t * F; i++) T.push([v, n]); }, run = (r, n) => { for (let i = 0, m = Math.ceil((x1 - x0) / r * F); i < m; i++) { const v = x0 + i * r / F; T.push([v, n]); if (v <= 0 && v + r / F > 0) hold(0, r < 1 ? 1.2 : 0, n); } }; run(1, '실제 빠르기'); hold(x1, .3, '실제 빠르기'); run(slow, `느리게 ${slow}배`); hold(x1, .5, `느리게 ${slow}배`);
      const txt = (t, px, y, o = {}) => { x.font = `${o.b || 800} ${px}px ${FONT}`; x.fillStyle = o.c || '#fff'; x.textAlign = o.a || 'center'; x.textBaseline = 'middle'; x.fillText(t, o.x ?? W / 2, y, W - 100); }, [sa] = find(C.pick.a), [sb] = find(C.pick.b), kind = d.b.label, best = d.rows.filter((r) => r.v !== 'same').slice(0, 3);
      const frame = (nm, v) => { x.fillStyle = '#081226'; x.fillRect(0, 0, W, H); txt(`${golf ? '골프' : '탁구'} 스윙 비교`, 64, 130); txt(`${kind} · ${sa.date === sb.date ? sa.date : `${sa.date} → ${sb.date}`}`, 38, 212, { b: 600, c: '#9fb0d0' }); x.drawImage(s, 0, 290); const e = phase(v); txt(e.u < .07 ? e.q.name : nm, 44, 1590, { c: e.u < .07 ? '#ffde4d' : '#cfe0ff' }); best.slice(0, 2).forEach((r, i) => { txt(r.name, 34, 1680 + i * 92, { a: 'left', x: 70, b: 600, c: '#9fb0d0' }); txt(`${num(r.a, r.unit)} → ${num(r.b, r.unit)}`, 46, 1680 + i * 92, { a: 'right', x: W - 70 }); }); };
      let last = null, n = 0; for (const [i, [v, nm]] of T.entries()) { if (C.stop || C.dead || seq !== C.seq) throw new Error('중지'); if (last !== v + nm) { last = v + nm; const A = pose(d.a, v).i, B = pose(d.b, toB(v)).i; if (C.mode === 'side') await C.reel.a?.get(A); if (C.mode !== 'line') await C.reel.b?.get(B); sx.setTransform(1, 0, 0, 1, 0, 0); paint(sx, W, 1240, v, 2.4); frame(nm, v); } await vs.add(i / F, 1 / F); if (++n % 10 === 0) { said(`영상을 만드는 중입니다. ${Math.round(100 * i / T.length)}%`); await new Promise((r) => setTimeout(r)); } }
      if (best.length) { x.fillStyle = '#081226'; x.fillRect(0, 0, W, H); txt('달라진 점', 76, 420); best.forEach((r, i) => { const y = 640 + i * 290; txt(r.name, 40, y, { b: 600, c: '#9fb0d0' }); txt(`${num(r.a, r.unit)} → ${num(r.b, r.unit)}`, 84, y + 84); if (r.v === 'better' || r.v === 'worse') txt(r.v === 'better' ? '기준에 가까워짐' : '기준에서 멀어짐', 36, y + 160, { b: 700, c: r.v === 'better' ? '#31d0a0' : '#ff8d98' }); }); txt('영상 한 대로 어림한 값입니다', 30, 1700, { b: 500, c: '#9fb0d0' }); for (let i = 0; i < 15; i++) await vs.add((T.length + i * 6) / F, 6 / F); }
      await out.finalize(); const blob = new Blob([target.buffer], { type: 'video/mp4' }), name = `${golf ? '골프' : '탁구'}_스윙비교_${sb.date}.mp4`; C.film = blob; said(`다 됐습니다(${(blob.size / 1e6).toFixed(1)}MB). 단추를 누르면 공유 창이 열리고, '비디오 저장'을 누르면 사진 앱에 들어갑니다.`); b.textContent = '저장·공유'; b.onclick = () => ui.share(blob, name); E.fin = () => { b.textContent = '비교 영상 저장'; b.onclick = film; said(was); E.fin = null; };
    } catch (e) { try { await out?.cancel(); } catch {} b.textContent = '비교 영상 저장'; b.onclick = film; said(was); if (e.message !== '중지') { console.error(e); ui.toast('영상을 만들지 못했습니다. ' + e.message); } } C.busy = false; try { lk?.release(); } catch {}
  }
  E.save.onclick = film; const changed = () => { if (!C.busy) E.fin?.(); }; box.addEventListener('click', (e) => { if (e.target.closest('.cxseg,.cxparts,.cxsug')) changed(); });
  const _slots = slots; slots = function () { changed(); _slots(); }; // 스윙을 바꾸면 만든 영상 단추도 처음으로
  const ro = new ResizeObserver(() => { if (C.d && cv.clientWidth) { marks(); draw(); } }); ro.observe(cv);
  return { open, stop: () => { setPlay(false); C.stop = true; }, end: () => { C.dead = true; C.stop = true; setPlay(false); ro.disconnect(); C.reel.a?.end(); C.reel.b?.end(); box.innerHTML = ''; }, state: C, draw, seekTo };
}
