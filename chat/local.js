/* AI 비서의 휴대폰 부분(탁구 앱·골프 앱·골프 스윙 레슨). PC에서 앱을 만들 때(③ 올리기) 이 파일과 자료(kb.json)를 앱 폴더의 chat/에 넣는다.
   - 바로 찾기: kb.json(설명·이론)과 이 휴대폰의 기록에서 찾는다. 인터넷 없이 된다. 찾는 방식은 PC의 sportcore/chat_kb.py와 같다(바꾸면 둘 다 바꿀 것).
   - AI 답: 드라이브가 연결돼 있으면 질문과 찾은 기록을 내 드라이브 전달함에 맡기고, 켜져 있는 PC가 Claude 구독과 내 PC AI로 답한 글을 받아 온다(sportcore/chatbot.py phone_job).
   - 앱 파일은 공개 주소에 올라가므로 암호나 키를 이 파일에 넣지 않는다. 연결 정보는 휴대폰 안에만 있다. */
(function () {
  'use strict';
  const me = document.currentScript, dir = me.src.replace(/[^/]*$/, ''), APP = me.dataset.app, TT = APP === 'tt', SWING = me.dataset.page === 'swing', P = 'cb_' + APP + '_';
  const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 공간이 없으면 이번만 */ } };
  const LS = { get: (k, d) => get(P + k, d), set: (k, v) => set(P + k, v) };
  const home = () => (TT ? document.documentElement.dataset.step === 'home' : typeof HOME !== 'undefined' && HOME);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- 자료에서 찾기 (chat_kb.py와 같은 식) ---------- */
  let KB = null;
  const JOSA = /(으로는|에서는|이라는|하려면|하면|하고|해서|에서|에게|으로|까지|부터|이나|라는|처럼|보다|이|가|을|를|은|는|에|도|의|로|와|과|만|면|요)$/;
  const strip = (w) => { const m = JOSA.exec(w); return m && /[가-힣]{2}$/.test(w.slice(0, m.index)) ? w.slice(0, m.index) : w; };
  function tok(s) { const out = []; for (const r of (s || '').toLowerCase().match(/[가-힣]+|[a-z0-9]+/g) || []) { if (r.length === 1 || !/^[가-힣]/.test(r)) out.push(r); else for (let i = 0; i + 1 < r.length; i++) out.push(r.slice(i, i + 2)); } return out.filter((t) => !KB.stop.has(t)); }
  function words(q) { const more = Object.entries(KB.syn).filter(([a, b]) => q.includes(a) && !q.includes(b)).map((x) => x[1]); return [([q, ...more].join(' ').match(/[가-힣]+|[A-Za-z0-9]+/g) || []).map((w) => strip(w).toLowerCase()), more.length > 0]; }
  async function load() {
    if (KB) return KB;
    const j = await (await fetch(dir + 'kb.json')).json(); KB = { ...j, stop: new Set(j.stop), df: new Map() };
    KB.docs = j.docs.map((d) => { const tf = new Map(), t3 = tok(d.t); for (const t of [...t3, ...t3, ...t3, ...tok(d.x)]) tf.set(t, (tf.get(t) || 0) + 1); for (const t of tf.keys()) KB.df.set(t, (KB.df.get(t) || 0) + 1); return { ...d, tf, len: [...tf.values()].reduce((a, b) => a + b, 0), head: new Set(tok(d.t.split(' › ').pop())), low: (d.t + ' ' + d.x).toLowerCase() }; });
    KB.avg = KB.docs.reduce((a, d) => a + d.len, 0) / Math.max(1, KB.docs.length); return KB;
  }
  function search(q, sport, n) {
    const [ws, more] = words(q), N = KB.docs.length; let want = [...new Set(tok(ws.join(' ')))]; if (more) { const w = want.filter((t) => KB.df.get(t)); if (w.length) want = w; } if (!want.length) return [];
    const long = ws.filter((w) => w.length > 2 && !KB.stop.has(w)), idf = Object.fromEntries(want.map((t) => { const f = KB.df.get(t) || 0; return [t, Math.log(1 + (N - f + .5) / (f + .5))]; })), top = want.reduce((a, t) => a + idf[t], 0), hits = [];
    KB.docs.forEach((d, i) => {
      let s = 0, have = 0; for (const t of want) { const f = d.tf.get(t); if (f) { s += idf[t] * f * 2.2 / (f + 1.2 * (.4 + .6 * d.len / KB.avg)); have += idf[t]; } }
      const inHead = want.filter((t) => d.head.has(t)); if (have / top < (inHead.length ? .2 : .3)) return;
      s *= d.w * (.4 + have / top) * (1 + 1.2 * inHead.reduce((a, t) => a + idf[t], 0) / top) * (1 + .7 * long.filter((w) => d.low.includes(w)).length / Math.max(1, long.length)) * (sport && d.p && d.p !== sport ? .45 : 1); if (s >= 6) hits.push([s, i]);
    });
    hits.sort((a, b) => b[0] - a[0] || a[1] - b[1]); const out = [], seen = {};
    for (const [s, i] of hits) { const d = KB.docs[i]; if (s < hits[0][0] * .35 || (seen[d.t] || 0) >= 2) continue; seen[d.t] = (seen[d.t] || 0) + 1; out.push({ src: d.s, sport: d.p, title: d.t, text: d.x, url: d.u || '', kind: KB.kind[d.s], score: Math.round(s * 100) / 100 }); if (out.length >= n) break; }
    return out;
  }
  function findNotes(q) { const W = (s) => new Set(tok(words(s)[0].join(' '))), a = W(q); return LS.get('notes', []).filter((n) => { const b = W(n.question), c = [...a].filter((t) => b.has(t)).length; return a.size && b.size && 2 * c / (a.size + b.size) >= .45; }).slice(0, 2); }

  /* ---------- 이 휴대폰의 기록에서 찾기 (숫자는 저장된 값만) ---------- */
  const day = (at) => { const d = new Date(at), p = (v) => String(v).padStart(2, '0'); return isNaN(d) ? '-' : `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }, n1 = (v, d = 1) => (v == null || !isFinite(v) ? '-' : String(+(+v).toFixed(d)));
  const none = (title, text) => ({ title, text, cols: [], rows: [] });
  const rows = () => new Promise((ok) => { const q = indexedDB.open('ttm', 1); q.onupgradeneeded = () => q.result.createObjectStore('r', { keyPath: 'id' }); q.onerror = () => ok([]); q.onsuccess = () => { const d = q.result; try { const g = d.transaction('r').objectStore('r').getAll(); g.onsuccess = () => { ok(g.result); d.close(); }; g.onerror = () => { ok([]); d.close(); }; } catch (e) { ok([]); d.close(); } }; });
  const generic = (n) => /^(왼쪽.*|오른쪽.*|선수\s*[a-z0-9]?|레슨생|상대.*|나|코치)$/i.test(n || '') || !n;
  async function ttData(q) {
    const all = (await rows()).sort((a, b) => b.id - a.id), names = [...new Set(all.flatMap((r) => [...Object.values(r.names || {}), r.who?.name]).filter((n) => !generic(n)))], who = names.filter((n) => n.length > 1 && q.includes(n)), out = [];
    const kind = (r) => (r.person || r.mode === 'person' ? '선수 자세' : r.stu ? '레슨' : '경기'), ttl = (r) => (r.person || r.mode === 'person' ? (r.who?.name || '선수 자세') : r.stu ? `${r.names[r.stu]} 레슨` : `${r.names?.L} 대 ${r.names?.R}`);
    const max = (r) => Math.max(0, ...(r.sum?.strokes || []).filter((s) => !s.serve && !s.est && s.kmh != null).map((s) => s.kmh)), mine = who.length ? all.filter((r) => who.some((n) => [...Object.values(r.names || {}), r.who?.name].includes(n))) : all, ask = /기록|몇 ?(개|번|경기)|최근|지난|마지막|언제|결과|요약|전적|목록/.test(q), how = /방법|어떻게|저장|지우|삭제|어디/.test(q) || (/왜|연습|고치/.test(q) && !who.length && !/기록/.test(q));
    if (/(속도|빠른|시속|스피드|km)/.test(q) && /(얼마|최고|최대|가장|평균|내|몇|최근|지난)/.test(q) && !how) {
      const v = mine.filter((r) => max(r) > 0).map((r) => [r, max(r)]).sort((a, b) => b[1] - a[1]);
      out.push(v.length ? { title: '분석별 공 속도', text: `가장 빠른 공은 ${day(v[0][0].at)} ${ttl(v[0][0])}의 시속 ${n1(v[0][1], 0)}km입니다. 카메라 1대로 추정한 값입니다.`, cols: ['날짜', '분석', '최고(km/h)', '가장 긴 랠리(타)'], rows: v.slice(0, 10).map(([r, m]) => [day(r.at), ttl(r), n1(m, 0), r.sum.hitsMax || '-']) } : none('분석별 공 속도', '이 휴대폰에는 공 속도가 나온 분석이 아직 없습니다.'));
    } else if ((who.length || ask) && !how) {
      const les = /레슨|스윙|자세/.test(q), mat = /경기|시합|전적/.test(q), sel = mine.filter((r) => (les && !mat ? kind(r) !== '경기' : mat && !les ? kind(r) === '경기' : true));
      if (sel.length) { const r = sel[0], L = [`${who.length ? who.join(', ') + ' ' : ''}분석 ${sel.length}개, 가장 최근은 ${day(r.at)} ${ttl(r)}입니다.`]; if (r.sum) { L.push(`가장 최근 분석: ${r.stu ? '연속 타구' : '랠리'} ${r.sum.rallies.length}번, 평균 ${n1(r.sum.hitsMean)}타, 최고 ${r.sum.hitsMax}타${max(r) ? `, 가장 빠른 공 시속 ${n1(max(r), 0)}km` : ''}.`); for (const h of r.stu ? [r.stu] : ['L', 'R']) { const p = r.sum.players?.[h]; if (p) L.push(`- ${r.names[h]}: 타구 ${p.strokes}번${p.serves ? `, 서브 ${p.serves}번` : ''}${p.speed ? `, 보통 시속 ${n1(p.speed.med, 0)}km` : ''}`); } }
        out.push({ title: '이 휴대폰의 분석 기록', text: L.join('\n'), cols: ['날짜', '종류', '제목', '랠리·스윙'], rows: sel.slice(0, 10).map((x) => [day(x.at), kind(x), ttl(x), x.sum ? x.sum.rallies.length : x.person?.swings?.length || '-']), more: Math.max(0, sel.length - 10) });
      } else if (ask && !who.length) out.push(none('이 휴대폰의 분석 기록', '이 휴대폰에는 아직 분석 기록이 없습니다.'));
    }
    return { data: out, names };
  }
  const clubKo = (c) => { c = String(c || ''); const m = /^(\d+)([WHI])$/.exec(c); return { DR: '드라이버', PT: '퍼터', PW: '피칭 웨지', SW: '샌드 웨지', AW: '어프로치 웨지', GW: '갭 웨지', LW: '로브 웨지' }[c] || (m ? `${m[1]}번 ${{ W: '우드', H: '유틸리티', I: '아이언' }[m[2]]}` : c); };
  const CL = { 드라이버: 'DR', 우드: 'W', 유틸: 'H', 하이브리드: 'H', 아이언: 'I', 웨지: 'WEDGE', 퍼터: 'PT', 샌드: 'SW', 피칭: 'PW' };
  function golfData(q) {
    const out = [], prof = get('sascaddie_prof', {});
    if (/비거리|캐리|몇 ?(m|미터|야드)|\d ?번.*거리|(아이언|우드|웨지|유틸|드라이버).*거리|(거리|클럽).*(얼마|몇|표|알려|보여)|내 ?클럽|클럽별/.test(q) && !/늘리|늘려|줄어|손실|연습|왜|GPS|위치/i.test(q)) {
      const cs = (prof.clubs || []).filter((c) => c.carry), kd = (Object.entries(CL).find(([k]) => q.includes(k)) || [])[1], num = (/(\d+)\s*번/.exec(q) || [])[1], ok = (c) => { const k = String(c.club); return !(num && !k.startsWith(num)) && (!kd || k === kd || ('WHI'.includes(kd) && new RegExp('^\\d+' + kd + '$').test(k)) || (kd === 'WEDGE' && /^\D+W$/.test(k))); }; let sel = cs.filter(ok); if (!sel.length) sel = cs;
      out.push(cs.length ? { title: '내 클럽 거리', text: sel.length === 1 ? `${clubKo(sel[0].club)} 캐리는 ${n1(sel[0].carry, 0)}m${sel[0].total ? `, 구른 거리까지 ${n1(sel[0].total, 0)}m` : ''}입니다.` : '골퍼 정보에 적힌 클럽별 거리입니다.', cols: ['클럽', '캐리(m)', '전체(m)'], rows: sel.slice(0, 16).map((c) => [clubKo(c.club), n1(c.carry, 0), n1(c.total, 0)]) } : none('내 클럽 거리', '이 휴대폰에는 클럽 거리가 없습니다. PC에서 골퍼 정보를 넣고 코스를 다시 받으면 들어옵니다.'));
    }
    if (/스코어|평균 ?타|타수|퍼트 ?(수|몇|평균)|라운드.*(기록|결과|통계|평균|몇|최근|지난)|(최근|지난|마지막).*라운드|몇 ?타/.test(q) && !/방법|어떻게|저장/.test(q)) {
      const rs = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!/^sascaddie_/.test(k)) continue; const o = get(k, null); if (o && o.app === 'sas-caddie' && o.scores) rs.push(o); }
      const T = (o) => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0), use = rs.filter((r) => Object.keys(r.scores).length || (r.shots || []).length).sort((a, b) => String(b.date).localeCompare(String(a.date))), full = use.filter((r) => Object.keys(r.scores).length >= 18);
      out.push(use.length ? { title: '이 휴대폰의 라운드 기록', text: `라운드 ${use.length}개, 가장 최근은 ${use[0].date} ${use[0].course_name}입니다.${full.length ? ` 18홀을 모두 적은 ${full.length}개의 평균은 ${n1(full.reduce((a, r) => a + T(r.scores), 0) / full.length)}타입니다.` : ''}`, cols: ['날짜', '골프장', '적은 홀', '타수', '퍼트'], rows: use.slice(0, 10).map((r) => [r.date, r.course_name, Object.keys(r.scores).length, T(r.scores) || '-', T(r.putts) || '-']), more: Math.max(0, use.length - 10) } : none('이 휴대폰의 라운드 기록', '이 휴대폰에는 라운드 기록이 아직 없습니다.'));
    }
    if (/스윙.*(점수|기록|변화|추세|최근|지난|몇)|(최근|지난|내) ?스윙|자주 (나|나오|하)|내 ?문제|고칠 ?점|뭘 고쳐|무엇을 고쳐|늘었/.test(q)) {
      const h = get('gs_hist', []), F = (KB.faults || {}), nm = (k) => F[k] || k, sc = h.filter((r) => r.t != null), cnt = {}; h.forEach((r) => (r.f || []).forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; })); const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5), last = h[h.length - 1];
      out.push(h.length ? { title: '스윙 레슨 기록', text: [`스윙 분석 ${h.length}번${sc.length ? `, 최근 점수 ${n1(sc[sc.length - 1].t)}점(${sc[sc.length - 1].d})` : ''}${sc.length > 1 ? `, 처음 ${n1(sc[0].t)}점` : ''}.`, top.length ? '자주 나온 문제: ' + top.map(([k, n]) => `${nm(k)} ${n}번`).join(', ') : '', (last.f || []).length ? '가장 최근 스윙에서 고칠 점: ' + last.f.slice(0, 5).map(nm).join(', ') : ''].filter(Boolean).join('\n'), cols: ['날짜', '클럽', '점수', '고칠 점'], rows: h.slice(-10).reverse().map((r) => [r.d || '-', clubKo(r.c) || '-', n1(r.t), (r.f || []).slice(0, 2).map(nm).join(', ') || '-']), more: Math.max(0, h.length - 10) } : none('스윙 레슨 기록', '이 휴대폰에는 스윙 분석 기록이 아직 없습니다.'));
    }
    if (/(저장|등록|받아|있는).*(골프장|코스)|(골프장|코스).*(목록|몇|저장된|있어|있나|뭐)/.test(q) && !/방법|어떻게|지우|삭제|어디/.test(q)) {
      const L = get('sascaddie_lib', {}), it = (Array.isArray(L) ? L : Object.values(L)).map((x) => x && (x.name || x.course?.name)).filter(Boolean); if (it.length) out.push({ title: '받아 둔 골프장', text: `이 휴대폰에 골프장 ${it.length}곳이 있습니다.`, cols: ['골프장'], rows: it.slice(0, 15).map((n) => [n]), more: Math.max(0, it.length - 15) });
    }
    return { data: out, names: [prof.name].filter((n) => !generic(n)) };
  }

  /* ---------- PC의 두 AI에게 넘기기 (내 드라이브 전달함, yt.js와 같은 스크립트) ---------- */
  const drive = () => { const d = get(TT ? 'ttm_drive' : 'sascaddie_drive', null); return d && d.u && d.k ? d : null; };
  const scr = TT ? '휴대폰 탁구 앱' : '휴대폰 골프 앱', OLD = `드라이브 연결 스크립트가 예전 것입니다. PC 프로그램의 비서 창에서 설정을 열어 [스크립트 복사]를 누르고, Apps Script에 바꿔 붙인 뒤 새 버전으로 배포해 주세요(한 번만).`;
  async function call(d, yt, tries = 1) {
    for (let k = 0; ; k++) {
      try {
        let r; try { r = await fetch(d.u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: d.k, yt }), redirect: 'follow', credentials: 'omit', cache: 'no-store' }); } catch (e) { throw new Error('인터넷에 연결되지 않아 이 휴대폰의 자료로만 답했습니다.'); }
        let j; try { j = await r.json(); } catch (e) { throw new Error('드라이브 스크립트의 답을 읽지 못했습니다. 배포할 때 액세스 권한이 ‘모든 사용자’여야 합니다.'); }
        if (!j.ok) throw Object.assign(new Error(j.error === 'key' ? '드라이브 연결 암호가 다릅니다. PC에서 연결 코드를 다시 받아 주세요.' : j.error === 'size' || j.error === 'op' ? OLD : '드라이브 스크립트 오류: ' + j.error), { code: j.error || 'fail' });
        return j;
      } catch (e) { if (e.code || k + 1 >= tries) throw e; await wait(1500 * (k + 1)); }
    }
  }
  let turns = LS.get('turns', []); const byId = (id) => turns.find((t) => t.id === id), keep = () => { turns = turns.slice(-20); LS.set('turns', turns); };
  const newId = () => 'cb' + Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => 'abcdefghijklmnopqrstuvwxyz0123456789'[v % 36]).join('');
  let session = LS.get('session', ''); if (!session) { session = newId(); LS.set('session', session); }
  const shots = new Map();      // 보낸 장면은 이 휴대폰에 저장하지 않는다(앱을 닫으면 사라짐). 작은 그림만 대화에 남는다
  async function relay(t, names, scene) {
    const d = drive(), say = (text) => { t.wait = { busy: true, text }; }; let jid = t.job && t.job.id;
    try {
      if (!jid) {
        const h = await call(d, { op: 'hello' }, 2); if (!h.yt) throw new Error(OLD);
        if (!h.pc || h.now - h.pc > 150e3) { t.wait = { text: 'PC 프로그램이 꺼져 있어 이 휴대폰의 자료로만 답했습니다. PC에서 run_studio.bat을 켜고 1분쯤 뒤에 다시 물으면 두 AI의 답도 받습니다.', again: true }; return keep(); }
        jid = newId(); const f = await call(d, { op: 'put', id: jid, i: 0, b64: JSON.stringify({ q: t.question, app: APP, s: session, data: t.base.data.filter((x) => x.rows.length), names, ...(scene ? { scene: { ...scene, images: scene.images.map((x) => ({ label: x.label, key: x.key, b64: x.b64 })) } } : {}) }) }, 2);
        await call(d, { op: 'ask', id: jid, url: 'https://www.youtube.com/chatq?f=' + f.fid }, 2); t.job = { id: jid, at: Date.now(), n: 0 }; say('내 PC에 질문을 넘겼습니다. 받는 데 15초쯤 걸립니다.'); keep();
      }
      let miss = 0;
      for (;;) {
        await wait(document.hidden ? 5000 : 2200); if (!byId(t.id)) return call(d, { op: 'drop', id: jid }).catch(() => {});
        if (Date.now() - t.job.at > 9 * 60e3) throw new Error('PC가 시간 안에 답하지 못했습니다.');
        let j; try { j = (await call(d, { op: 'look', id: jid })).job; miss = 0; } catch (e) { if (e.code || ++miss > 8) throw e; continue; }
        if (!j) throw new Error('맡긴 질문이 없어졌습니다.');
        if (j.st === 'fail') throw new Error(/유튜브 영상 링크/.test(j.text || '') ? 'PC 프로그램이 이전 버전입니다. PC에서 검은 창을 닫고 run_studio.bat을 다시 실행해 주세요.' : j.text || 'PC에서 답하지 못했습니다.');
        if (j.st === 'work' && !t.job.n) say('PC의 두 AI가 답을 쓰고 있습니다.');
        if ((j.n || 0) > t.job.n) { const r = JSON.parse((await call(d, { op: 'get', id: jid, i: j.n - 1 }, 3)).b64); if (t.base.scene && !r.scene) throw new Error('PC 프로그램이 이전 버전이라 장면을 보지 못했습니다. PC에서 검은 창을 닫고 run_studio.bat을 다시 실행해 주세요.'); t.job.n = j.n; t.answers = r.answers || {}; if (r.data && !t.base.data.some((x) => x.rows.length)) { t.base.data = r.data.map((x) => ({ ...x, go: '' })); t.kind = 'data'; } if (!r.done) say('다른 AI의 답을 기다리고 있습니다.'); keep(); if (r.done) break; }
        else if (j.st === 'done') break;
      }
      delete t.wait; delete t.job; keep(); call(d, { op: 'drop', id: jid }, 2).catch(() => {});
    } catch (e) { t.wait = { text: e.message, again: true }; delete t.job; keep(); if (jid) call(d, { op: 'drop', id: jid }).catch(() => {}); }
  }
  const link = () => { const d = drive(); return !d ? { why: '드라이브 연결 전입니다. 이 휴대폰의 자료와 기록에서만 찾습니다. ' + (connect() ? '' : `PC 프로그램의 ‘${scr}’ 화면에서 연결 QR을 찍으면 PC의 두 AI에게도 물을 수 있습니다.`), need: 'drive' } : { why: '내 구글 드라이브에 연결됨. PC 프로그램이 켜져 있으면 두 AI가 답합니다.', need: '' }; };
  const connect = () => (TT ? window.__drive : typeof driveSheet === 'function' ? driveSheet : null) || null;
  const state = async () => { await load().catch(() => {}); return { config: { ai: LS.get('ai', true) }, picks: {}, link: link(), notes: LS.get('notes', []), turns: JSON.parse(JSON.stringify(turns)) }; };      // 복사본을 줘야 화면이 바뀐 것을 알아챈다
  const api = {
    state,
    async scene(id) { const s = shots.get(id); if (!s) throw new Error('앱을 다시 열면 보낸 장면이 지워집니다. 장면을 다시 골라 주세요.'); return s; },
    async ask(q, scene) {
      try { await load(); } catch (e) { throw new Error('비서 자료를 읽지 못했습니다. 인터넷이 될 때 앱을 한 번 다시 열어 주세요.'); }
      q = q.replace(/[ \t]+/g, ' ').slice(0, 1000); const { data, names } = scene ? { data: [], names: [] } : TT ? await ttData(q) : golfData(q), has = data.some((x) => x.rows.length), plain = has && /기록|얼마|몇|언제|평균|전적|최근|지난|목록/.test(q) && !/방법|어떻게|왜|연습|고치/.test(q);
      const t = { id: 'p' + Date.now(), at: Date.now() / 1000, question: q, kind: data.length ? 'data' : 'help', sport: APP, src: APP, base: { data, docs: plain ? [] : scene ? search(q + ' ' + (scene.hint || ''), APP, 9).filter((d) => d.kind !== '설명서').slice(0, 3) : search(q, APP, 5), notes: findNotes(q), ...(scene ? { scene: { title: scene.title, facts: scene.facts, only: scene.only, items: scene.images.map((x) => ({ label: x.label, key: x.key, thumb: x.thumb })) } } : {}) }, answers: {}, pick: null };
      if (scene) { shots.set(t.id, scene); if (shots.size > 3) shots.delete(shots.keys().next().value); }
      if (LS.get('ai', true)) { if (drive()) { t.wait = { busy: true, text: '내 PC를 부르고 있습니다.' }; relay(t, names, scene); } else t.wait = { text: 'Claude와 내 PC AI의 답도 받으려면 드라이브 연결이 필요합니다.', need: 'drive' }; }
      turns.push(t); keep(); return JSON.parse(JSON.stringify(t));
    },
    turn: async (id) => { const t = byId(id); if (!t) throw new Error('그 질문을 찾지 못했습니다.'); return JSON.parse(JSON.stringify(t)); },
    set: async (k, v) => { LS.set(k, v); return state(); },
    note: async (question, answer) => { question = question.trim(); answer = answer.trim(); if (!question || !answer) throw new Error('질문과 답을 모두 적어 주세요.'); const n = [{ id: Date.now(), question, answer }, ...LS.get('notes', [])].slice(0, 100); LS.set('notes', n); return { notes: n }; },
    noteOff: async (id) => { const n = LS.get('notes', []).filter((x) => x.id !== id); LS.set('notes', n); return { notes: n }; },
    clear: async () => { shots.clear(); turns = []; keep(); session = newId(); LS.set('session', session); return state(); },
  };
  function resume() { for (const t of turns) if (t.wait && t.wait.busy) { if (t.job && drive() && Date.now() - t.job.at < 9 * 60e3) relay(t, []); else { t.wait = { text: '앱을 닫아 답을 받지 못했습니다.', again: true }; delete t.job; } } }

  /* ---------- 화면에 붙이기 ---------- */
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = dir + 'chat.css';
  const js = document.createElement('script'); js.src = dir + 'chat.js';
  js.onload = () => {
    const root = (TT && document.getElementById('app')) || document.body;
    const ui = CHAT.mount({
      app: APP, root, sport: () => APP, api, goName: () => '', go() {}, get connect() { return connect(); }, turned: () => document.documentElement.classList.contains('turned'),
      hello: TT ? '앱 사용법, 탁구 이론과 연습, 이 휴대폰의 분석 기록을 찾아 답합니다.' : '앱 사용법, 스윙 문제와 연습, 이 휴대폰의 클럽 거리와 라운드 기록을 찾아 답합니다.', toast() {},
      ex: () => (TT ? ['백핸드 드라이브 연습 방법은?', '최근 분석 기록 보여줘', '가장 빠른 공 속도는?', '촬영은 어떻게 해?'] : ['슬라이스 원인과 연습은?', '7번 아이언 거리는?', '최근 라운드 기록 보여줘', '스윙 영상은 어떻게 찍어?']),
    });
    Object.assign(window.CHAT, ui); resume();
    const fit = () => ui.show(!!home()); fit();       // 떠 있는 비서는 첫 화면에만. 다른 화면은 메뉴·위쪽 단추로 연다(아래 고정 단추를 가리지 않게)
    if (TT) new MutationObserver(fit).observe(document.documentElement, { attributes: true, attributeFilter: ['data-step'] });
    if (SWING) { const i = document.getElementById('info'), b = document.createElement('button'); b.id = 'chatB'; b.setAttribute('aria-label', 'AI 비서에게 묻기'); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 9h10"/><path d="M7 13h6"/></svg>'; b.onclick = () => ui.open(); if (i) i.before(b); }
  };
  document.head.append(css, js);
})();
