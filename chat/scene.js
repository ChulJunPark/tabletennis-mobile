/* AI 비서에게 보여 줄 장면: 지금 화면의 영상에서 치는 순간을 뽑고, 얼굴을 가리고, 프로그램이 잰 값을 글로 붙인다.
   PC(경기 분석 보기·레슨·골프)와 휴대폰 두 앱이 같이 쓴다. 화면(줄·단추)은 chat.js, 검사와 보관은 sportcore/chat_scene.py.
   - 영상 파일은 어디로도 보내지 않는다. 여기서는 정지 장면만 만들고, 보내는 것은 사람이 확인을 누른 뒤 chat.js가 한다.
   - 묶음(set) = { title, facts, hint, names, ex, shots: [{ c 캔버스, label, key, heads: [{x,y,r}] | null, spots: [{x,y,r}] }] }  (x·y·r은 캔버스 화소) */
(function () {
  'use strict';
  const SIDE = 1280, MAX = 6, TL = 2.74, TW = 1.525;
  const HAND = { fh: '포핸드 ', bh: '백핸드 ', FH: '포핸드 ', BH: '백핸드 ' }, SHOT = { drive: '드라이브', smash: '스매시', block: '블록·쇼트', cut: '커트', push: '짧은 공', knuckle: '너클' };
  const $ = (s) => document.querySelector(s), num = (v, d = 1) => (typeof v === 'number' && isFinite(v) ? String(+v.toFixed(d)) : null), sec = (t) => `${(+t).toFixed(1)}초`;
  const shown = (el) => !!(el && el.isConnected && el.getClientRects().length), ready = (v) => shown(v) && v.readyState > 0 && v.videoWidth > 0 && !v.error;

  /* ---------- 영상에서 한 장면씩 ---------- */
  const soon = (ms) => new Promise((r) => setTimeout(r, ms));
  function at(v, t) {              // t초로 옮기고 그 장면이 실제로 그려질 때까지 기다린다
    t = Math.max(0, Math.min((v.duration || 1e9) - 0.03, t));
    if (Math.abs(v.currentTime - t) < 0.002 && v.readyState >= 2 && !v.seeking) return Promise.resolve(t);
    return new Promise((ok, no) => {
      let paint = false, done = false;
      const end = (e) => { if (done) return; done = true; clearTimeout(tm); v.removeEventListener('seeked', on); e ? no(e) : ok(t); };
      const tm = setTimeout(() => end(new Error('영상에서 장면을 꺼내지 못했습니다. 영상을 한 번 재생한 뒤 다시 눌러 주세요.')), 9000);
      const on = async () => { if (v.seeking || Math.abs(v.currentTime - t) > 0.08) return; for (let i = 0; i < 12 && !paint; i++) await soon(30); end(); };
      v.addEventListener('seeked', on); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => { paint = true; }); v.currentTime = t;
    });
  }
  function cut(src, W, H, box) {   // box(0~1)만 잘라 긴 변 1280까지
    const b = box || [0, 0, 1, 1], sw = (b[2] - b[0]) * W, sh = (b[3] - b[1]) * H, k = Math.min(1, SIDE / Math.max(sw, sh)), c = document.createElement('canvas');
    c.width = Math.max(16, Math.round(sw * k)); c.height = Math.max(16, Math.round(sh * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, b[0] * W, b[1] * H, sw, sh, 0, 0, c.width, c.height);
    return { c, map: (px, py, pr) => ({ x: (px * W - b[0] * W) * k, y: (py * H - b[1] * H) * k, r: pr * H * k }) };
  }
  /* 관절(0~1, 0코 1·2눈 3·4귀 5·6어깨 11·12골반)에서 머리 자리. asp = 가로/세로. 반지름은 화면 높이에 대한 비율 */
  function head(k, asp) {
    const P = (i, m = 0.2) => (k[i] && k[i][2] >= m && isFinite(k[i][0]) ? [k[i][0] * asp, k[i][1]] : null), mid = (a, b) => (a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a || b), gap = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0);
    const f = [0, 1, 2, 3, 4].map((i) => P(i)).filter(Boolean), s = mid(P(5), P(6)), h = mid(P(11), P(12)), body = gap(s, h), size = body * 0.3 || gap(P(5), P(6)) * 0.45; let c = null, r = size;
    if (f.length) { c = [f.reduce((n, p) => n + p[0], 0) / f.length, f.reduce((n, p) => n + p[1], 0) / f.length]; r = Math.max(size, ...f.map((p) => gap(p, c) * 1.6)); } else if (s && h) { c = [s[0] + (s[0] - h[0]) * 0.32, s[1] + (s[1] - h[1]) * 0.32]; r = size * 1.25; }
    return c && r > 0.004 ? { x: c[0] / asp, y: c[1], r: Math.min(0.2, r) } : null;
  }
  const bodyBox = (k) => { const v = k.filter((p) => p[2] >= 0.3); if (v.length < 6) return null; const x = v.map((p) => p[0]), y = v.map((p) => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
  function around(bs, padX, padY) { // 사람들이 다 들어오게 자를 자리. 거의 전체면 자르지 않는다
    if (!bs.length) return null; const b = [Math.min(...bs.map((q) => q[0])) - padX, Math.min(...bs.map((q) => q[1])) - padY * 1.5, Math.max(...bs.map((q) => q[2])) + padX, Math.max(...bs.map((q) => q[3])) + padY].map((v) => Math.max(0, Math.min(1, v)));
    return (b[2] - b[0]) * (b[3] - b[1]) > 0.8 || b[2] - b[0] < 0.1 || b[3] - b[1] < 0.1 ? null : b;
  }
  const PC = document.body.classList.contains('sh');
  /* PC는 뽑은 사진에서 사람을 새로 찾아 심판·관중까지 가린다. 휴대폰은 분석 때 잡은 관절로 가리고, PC가 Claude에 보내기 전에 한 번 더 찾는다 */
  async function faces(shots, need) {
    if (!PC) return shots;
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'heads', images: shots.map((s) => b64(s.c.toDataURL('image/jpeg', 0.9))) }) }), d = await r.json();
      if (d.ok) shots.forEach((s, i) => { const h = d.heads[i] || []; s.heads = h.length >= need ? h : null; s.some = h.length ? h : s.some; });
    } catch (e) { console.warn('[장면]', e); }
    return shots;
  }
  /** jobs: [{t, label, key}], who(t) → [관절(0~1)…] | null, need: 그 화면에 있어야 할 사람 수 */
  async function grab(v, jobs, who, need, crop, table) {
    if (!v.videoWidth) throw new Error('영상이 아직 열리지 않았습니다.');
    const cur = v.currentTime, was = !v.paused, out = []; v.pause();
    try {
      for (const j of jobs) {
        await at(v, j.t); const W = v.videoWidth, H = v.videoHeight, K = (who && (await who(j.t, W, H))) || [], hs = K.map((k) => head(k, W / H)).filter(Boolean), bs = K.map(bodyBox).filter(Boolean);
        const q = cut(v, W, H, crop && bs.length >= need ? around(table ? bs.concat([table(j.t)]) : bs, need === 1 ? 0.12 : 0.05, 0.06) : null);
        out.push({ c: q.c, label: j.label, key: !!j.key, heads: hs.length >= Math.max(1, need) ? hs.map((h) => q.map(h.x, h.y, h.r)) : null, some: hs.map((h) => q.map(h.x, h.y, h.r)), spots: [] });
      }
    } finally { await at(v, cur).catch(() => {}); if (was) v.play().catch(() => {}); }
    return faces(out, Math.max(1, need));
  }

  /* ---------- 탁구 랠리: 마지막 세 번의 치는 순간 + 끝난 순간 ---------- */
  const place = (s) => { if (s.x == null || s.y == null || s.q === 'none') return '떨어진 곳을 보지 못함'; const own = s.h === 'L' ? s.x < TL / 2 : s.x > TL / 2; if (own) return '자기 코트 쪽에 떨어짐(네트에 걸렸을 수 있음)'; if (s.x < -0.03 || s.x > TL + 0.03 || s.y < -0.03 || s.y > TW + 0.03) return '탁구대 밖으로 나감'; const d = s.h === 'R' ? s.x : TL - s.x; return `상대 코트의 ${s.y < 0.3 || s.y > TW - 0.3 ? '사이드라인 쪽 ' : ''}${d < 0.35 ? '깊은 곳' : d > 0.95 ? '네트 앞 짧은 곳' : '가운데 깊이'}에 떨어짐`; };
  const stroke = (s) => (s.serve ? '서브' : s.tech && s.tech.kind ? (HAND[s.tech.side] || '') + (SHOT[s.tech.kind] || '타구') : '타구');
  function geo(ss) { const l = ss[ss.length - 1]; if (!l || l.x == null || l.y == null || l.q === 'none') return [null, 'unknown']; const o = l.h === 'L' ? 'R' : 'L', opp = l.h === 'L' ? l.x > TL / 2 : l.x < TL / 2, ins = l.x >= -0.03 && l.x <= TL + 0.03 && l.y >= -0.03 && l.y <= TW + 0.03; return ins && opp ? [l.h, ss.length === 1 && l.serve ? 'ace' : 'winner'] : [o, opp ? 'out' : 'net']; }
  function rally(R) {              // R = { n, all, r, ss, nm, win:[L|R|null, why], src }
    const { ss, nm, r } = R, k = ss.slice(-3), last = ss[ss.length - 1], tail = Math.min((r.end || last.t) + 0.1, last.t + 0.1), o = (h) => (h === 'L' ? 'R' : 'L');
    const jobs = k.map((s, i) => ({ t: s.th ?? s.t, label: `${nm[s.h]} 선수가 치는 순간(${stroke(s)}, ${ss.length - k.length + i + 1}번째 타구)`, key: i === k.length - 1 })).concat({ t: Math.max(tail, (last.th ?? last.t) + 0.1), label: '마지막 공이 떨어질 무렵', key: true });
    const [w, why] = R.win, res = { winner: '마지막 공이 상대 코트에 들어갔고 받지 못함', ace: '서브가 그대로 득점', miss: '마지막에 친 쪽의 범실', out: '마지막 공이 탁구대 밖으로 나감', net: '마지막 공이 네트를 넘지 못함' }[why];
    const facts = [`랠리 ${R.n}번(전체 ${R.all}개 중), ${sec(r.start)}~${sec(r.end)}, 모두 ${ss.length}번 침`, `화면 왼쪽: ${nm.L} 선수, 화면 오른쪽: ${nm.R} 선수`,
      w ? `득점: ${nm[w]} 선수, 실점: ${nm[o(w)]} 선수(${R.src})${res ? `. 까닭 추정: ${res}` : ''}` : '득점: 마지막 공을 보지 못해 알 수 없음', '타구 차례(마지막 8개까지):',
      ...ss.slice(-8).map((s, i) => `${ss.length - Math.min(8, ss.length) + i + 1}. ${nm[s.h]} 선수 ${stroke(s)}${s.kmh && !s.est ? `, 공 속도 약 ${Math.round(s.kmh)}km/h` : ''}, ${place(s)}`)];
    return { jobs, facts: facts.join('\n'), title: `랠리 ${R.n}번 (${sec(r.start)})`, names: [nm.L, nm.R], hint: '랠리 실점 리턴 자세', ex: ['이 랠리는 왜 이렇게 끝났어?', '진 선수는 마지막 공을 어떻게 쳐야 했어?', '두 선수의 준비 자세를 비교해 줘'] };
  }
  const now = (rs, t) => { let r = null; for (const x of rs) if (x.start - 1.2 <= t) r = x; return r || rs[0]; };

  /* ---------- 탁구 레슨 스윙 ---------- */
  function lesson(m, all, rep, who) {
    const nm = (HAND[m.side] || '') + (SHOT[m.kind] || '스윙'), f = (k, v, u, d) => (num(v, d) == null ? null : `${k}: ${num(v, d)}${u}`), i = all.indexOf(m) + 1, n = m.n ?? i;
    const facts = [`${n}번 스윙(전체 ${all.length}개 중), ${nm}, 치는 순간 ${sec(m.t)}`, f('라켓 속도', m.racket_speed, 'm/s'), num(m.path_deg) == null ? null : `스윙 방향: ${num(m.path_deg, 0)}도(+는 아래에서 위로)`, f('백스윙 때 무릎 각도', m.knee_back, '도(작을수록 많이 굽힘)', 0), f('치는 순간 팔꿈치 각도', m.elbow_imp, '도', 0),
      f('상체 회전', m.upper_rot, '도', 0), f('하체 회전', m.lower_rot, '도', 0), m.lower_leads == null ? null : `하체가 상체보다 먼저 돌았나: ${m.lower_leads ? '예' : '아니오'}`, num(m.chain_score) == null ? null : `발→허리→어깨→팔 연결 순서가 맞은 정도: ${Math.round(100 * m.chain_score)}%`, f('다음 준비까지', m.recover_s, '초'),
      m.cue ? `프로그램이 이 스윙에 한 말: ${m.cue}` : null, ...((rep && rep.fix) || []).slice(0, 3).map((x) => `이 레슨 전체에서 고칠 점: ${x.text}${x.drill ? ` / 연습: ${x.drill}` : ''}`), ...((rep && rep.good) || []).slice(0, 2).map((x) => `이 레슨 전체에서 좋은 점: ${x.text}`)].filter(Boolean);
    return { jobs: [{ t: m.t - (m.t_fwd || 0.25), label: '백스윙이 끝난 순간' }, { t: m.t, label: '치는 순간', key: true }, { t: m.t + (m.t_follow || 0.15), label: '휘두른 뒤', key: true }], facts: facts.join('\n'), title: `${n}번 스윙 · ${nm}`, names: who ? [who] : [], hint: nm + ' 자세 연습', ex: ['이 스윙에서 뭐가 문제야?', '가장 먼저 고칠 한 가지는?', '백스윙과 무릎은 괜찮아?'] };
  }
  const nearest = (S, t) => S.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));

  /* ---------- 화면마다: 지금 무엇을 보고 있나 ---------- */
  const G17 = (k, W, H) => k.slice(0, 17).map((p) => [p[0] / W, p[1] / H, p[2]]);
  function near(a, t) { let b = null; for (const p of a || []) if (Math.abs(p.t - t) < 0.12 && (!b || Math.abs(p.t - t) < Math.abs(b.t - t))) b = p; return b && b.k; }
  function golfSrc() {
    if (typeof G2 === 'undefined' || typeof G === 'undefined' || !G2.vw || G2.novid || !G.data || !G.data.report) return null;
    const v = $('#g2v'), V = G2.vw.views[G2.vi]; if (!ready(v) || !V) return null;
    const kp = (t) => { let j = 0; V.t.forEach((x, i) => { if (Math.abs(x - t) < Math.abs(V.t[j] - t)) j = i; }); return Math.abs(V.t[j] - t) < 0.15 && V.kp[j] ? [G17(V.kp[j], V.W, V.H)] : []; };
    return { v, need: 1, crop: false, who: kp, make() {
      const r = G.data.report, s = G.data.session || {}, ev = [['address', 0], ['top', 1], ['impact', 1], ['finish', 0]].filter(([e]) => V.events[e] != null), rows = (r.table || []).filter((x) => (x.view === V.view || x.view === 'any') && x.value != null), bad = rows.filter((x) => x.grade && x.grade !== 'ok');
      const line = (x) => `${x.name}: ${x.value}${x.unit || ''}(기준 ${x.lo}~${x.hi}${x.unit || ''}${x.grade && x.grade !== 'ok' ? ', 벗어남' : ''})`;
      const facts = [`클럽: ${s.club || '모름'}, 촬영 방향: ${V.view_ko || ''}, ${V.hand === 'L' ? '왼손잡이' : '오른손잡이'}`, r.score && r.score.total != null ? `스윙 점수: ${Math.round(r.score.total)}점` : '', ...bad.slice(0, 9).map(line), ...rows.filter((x) => !bad.includes(x)).slice(0, 4).map(line), ...(r.lessons || []).filter((l) => !l.view || l.view === V.view || l.view === 'any').slice(0, 3).map((l) => `프로그램이 본 문제: ${l.name}. ${l.what || ''}${l.drills && l.drills[0] ? ` / 연습: ${l.drills[0].name}` : ''}`)].filter(Boolean);
      return { jobs: ev.map(([e, k]) => ({ t: V.t[Math.max(0, Math.min(V.t.length - 1, V.events[e] - V.f0))] + 0.001, label: (V.event_ko || {})[e] || e, key: !!k })), facts: facts.join('\n'), title: `${s.title || '골프 스윙'} · ${V.view_ko || ''}`, names: [G.data.profile && G.data.profile.name].filter(Boolean), hint: (r.lessons && r.lessons[0] ? r.lessons[0].name : '골프 스윙 자세') + ' 연습', ex: ['이 스윙에서 뭐가 문제야?', '가장 먼저 고칠 한 가지는?', '톱과 임팩트 자세를 봐 줘'] };
    } };
  }
  function pcSrc() {
    if (typeof S === 'undefined' || !S) return null;
    if (S.view === 'viewer' && S.tl && ready($('#video')) && (S.tl.rallies || []).length) {
      const v = $('#video'), tl = S.tl, n = tl.partners && Object.keys(tl.partners).length ? 4 : 2;
      const table = () => { const q = [[0, 0], [TL, 0], [0, TW], [TL, TW]].map(([x, y]) => tl.project(x, y, 0)), x = q.map((c) => c[0] / v.videoWidth), y = q.map((c) => c[1] / v.videoHeight); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };      // 사람을 잘못 잡았더라도 탁구대는 늘 들어가게
      return { v, need: n, crop: true, table, who: (t, W, H) => ['L', 'R'].flatMap((h) => [playerAt(h, t), n > 2 ? playerAt(h, t, 0.45, true) : null]).filter((p) => p && p.kp).map((p) => G17(p.kp, tl.width || W, tl.height || H)), make() {
        const r = now(tl.rallies, v.currentTime), ss = tl.strokes.filter((s) => s.rally === r.n); if (!ss.length) return null; const nm = rallyNames(ss[ss.length - 1], r.start), q = tl.score && tl.score.rallies && (tl.score.rallies[r.n] || tl.score.rallies[String(r.n)]); let win = geo(ss), src = '마지막 공 위치로 추정';
        if (q && q.winner && q.conf >= 0.5) { const id = q.sides || { L: 'A', R: 'B' }, h = id.L === q.winner ? 'L' : 'R'; if (win[0] !== h) win = [h, ss[ss.length - 1].h === h ? 'winner' : 'miss']; if (q.src && q.src !== 'rally') src = '점수판·음성으로 확인'; }
        return rally({ n: r.n, all: tl.rallies.length, r, ss, nm: { L: nm.L, R: nm.R }, win, src });
      } };
    }
    if (S.view === 'lesson' && typeof LS !== 'undefined' && LS.data && LS.data.result && (LS.data.result.strokes || []).length && ready($('#lsVideo')) && $('#lsVideo').src.includes('lesson_video')) {
      const v = $('#lsVideo'), sid = LS.sid;
      return { v, need: 1, crop: true, who: async (t) => { try { const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'heads', lesson: sid, times: [t] }) }), d = await r.json(); return d.heads && d.heads[0] ? [d.heads[0].kp] : []; } catch (e) { return []; } }, make: () => lesson(nearest(LS.data.result.strokes, v.currentTime), LS.data.result.strokes, LS.data.report, LS.data.person && LS.data.person.name) };
    }
    return S.view === 'golf' ? golfSrc() : null;
  }
  function phoneSrc() {
    const A = window.__tt; if (!A) return golfSrc();
    const R = A.R, v = $('#rv'); if (document.documentElement.dataset.step !== 'res' || !R || R.old || !ready(v)) return null;
    const raw = R.sum && R.sum.raw ? R.sum.raw : R.person ? { P: R.person.series } : {}, who = (t, W, H) => Object.values(raw).map((a) => near(a, t)).filter(Boolean).map((k) => G17(k, R.W || W, R.H || H)), need = Math.max(1, Object.keys(raw).length), L = R.lesson && R.lesson.result && R.lesson.result.strokes;
    if (L && L.length) return { v, need: 1, crop: true, who, make: () => lesson(nearest(L, v.currentTime), L, R.lesson.report || R.lesson, R.who && R.who.name) };
    const rs = R.sum && R.sum.rallies; if (!rs || !rs.length || R.stu) return { v, need, crop: false, who, make: () => null };
    return { v, need, crop: false, who, make() { const r = now(rs, v.currentTime), ss = R.sum.strokes.filter((s) => (s.rally != null ? s.rally === r.n : s.t >= r.start - 0.2 && s.t <= r.end + 0.3)); if (!ss.length) return null; const n = r.names || (R.out && R.out.tl && R.out.tl.names) || R.names || {}, o = R.out && R.out.outcome && R.out.outcome[r.n]; return rally({ n: r.n, all: rs.length, r, ss, nm: { L: n.L || '왼쪽', R: n.R || '오른쪽' }, win: o && o[0] ? [o[0], o[1]] : geo(ss), src: '마지막 공 위치로 추정' }); } };
  }
  const src = () => { try { return (document.body.classList.contains('sh') ? pcSrc() : phoneSrc()) || null; } catch (e) { console.warn('[장면]', e); return null; } };

  /* ---------- 밖에서 부르는 것 ---------- */
  /** 지금 화면에서 고를 수 있는 것: { auto: '랠리 3번 (12.3초)' | '', now: true|false } */
  function can() { const s = src(); if (!s) return { auto: '', now: false }; let m = null; try { m = s.make(); } catch (e) { console.warn('[장면]', e); } return { auto: m ? m.title : '', now: true }; }
  async function auto() { const s = src(), m = s && s.make(); if (!m) throw new Error('이 화면에는 고를 장면이 없습니다.'); const shots = await grab(s.v, m.jobs, s.who, s.need, s.crop, s.table); return { title: m.title, facts: m.facts, hint: m.hint, names: m.names, ex: m.ex, shots }; }
  async function frame() { const s = src(); if (!s) throw new Error('영상을 보는 화면에서 눌러 주세요.'); let m = null; try { m = s.make(); } catch (e) { /* 측정값 없이 */ } const t = s.v.currentTime, shots = await grab(s.v, [{ t, label: `지금 화면(${sec(t)})`, key: true }], s.who, s.need, false); return { title: m ? m.title : '지금 화면', facts: m ? m.facts : '', hint: m ? m.hint : '', names: m ? m.names : [], ex: m ? m.ex : ['이 자세에서 고칠 점은?'], shots }; }
  async function photos(list) {
    const shots = [];
    for (const f of [...list].filter((x) => /^image\//.test(x.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(x.name || '')).slice(0, MAX)) {
      const u = URL.createObjectURL(f), im = new Image(); im.src = u;
      try { await im.decode(); shots.push({ c: cut(im, im.naturalWidth, im.naturalHeight).c, label: `고른 사진 ${shots.length + 1}`, key: true, heads: null, some: [], spots: [] }); } catch (e) { throw new Error('이 사진을 열지 못했습니다. JPG나 PNG 사진으로 골라 주세요.'); } finally { URL.revokeObjectURL(u); }
    }
    if (!shots.length) throw new Error('사진 파일을 골라 주세요.');
    await faces(shots, 1);
    return { title: '고른 사진', facts: '', hint: '', names: [], ex: ['이 자세에서 고칠 점은?', '이 화면은 무슨 뜻이야?'], shots };
  }
  function bake(s, blur, side) {   // 얼굴과 손으로 누른 자리를 모자이크한 캔버스. 원본 캔버스는 그대로 둔다
    const k = side ? Math.min(1, side / Math.max(s.c.width, s.c.height)) : 1, c = document.createElement('canvas'); c.width = Math.round(s.c.width * k); c.height = Math.round(s.c.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s.c, 0, 0, c.width, c.height);
    for (const h of [...(blur ? s.heads || s.some || [] : []), ...s.spots]) {
      const r = h.r * 1.25, n = 5, m = document.createElement('canvas'); m.width = m.height = n; const q = m.getContext('2d'); q.imageSmoothingQuality = 'high';
      const t = document.createElement('canvas'); t.width = t.height = 40; t.getContext('2d').drawImage(s.c, h.x - r, h.y - r, 2 * r, 2 * r, 0, 0, 40, 40); q.drawImage(t, 0, 0, n, n);
      x.save(); x.beginPath(); x.arc(h.x * k, h.y * k, r * k, 0, 7); x.clip(); x.fillStyle = '#777'; x.fillRect((h.x - r) * k, (h.y - r) * k, 2 * r * k, 2 * r * k); x.imageSmoothingEnabled = false; x.drawImage(m, (h.x - r) * k, (h.y - r) * k, 2 * r * k, 2 * r * k); x.restore();
    }
    return c;
  }
  const b64 = (u) => u.slice(u.indexOf(',') + 1);
  /** 보낼 자료 */
  function pack(set, blur, only) { return { title: set.title, facts: set.facts, hint: set.hint, names: set.names, only: !!only, blur, unsure: set.shots.some((s) => !s.heads && !s.spots.length), images: set.shots.map((s) => ({ label: s.label, key: s.key, b64: b64(bake(s, blur).toDataURL('image/jpeg', 0.82)), thumb: bake(s, blur, 200).toDataURL('image/jpeg', 0.6) })) }; }
  /** 보냈던 장면(이미 가려진 것)을 다시 묶음으로 */
  async function unpack(d) { const shots = []; for (const m of d.images) { const im = new Image(); im.src = 'data:image/jpeg;base64,' + m.b64; await im.decode(); shots.push({ c: cut(im, im.naturalWidth, im.naturalHeight).c, label: m.label, key: m.key, heads: [], some: [], spots: [], sent: true }); } return { title: d.title, facts: d.facts, hint: d.hint, names: d.names || [], ex: [], shots }; }
  window.CBSCENE = { MAX, can, auto, frame, photos, bake, pack, unpack };
})();
