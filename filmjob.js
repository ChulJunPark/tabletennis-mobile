// 영상 만들기 일감(탁구). 앱을 닫아도 하던 자리부터 이어지게 보관하고, 원하면 PC에 맡긴다.
// 보관함 'ttm-job'의 열쇠: meta(어떤 일인지) · R(분석 결과) · src(쓸 구간만 담은 영상) · sig/p0…/v0…(film.js가 둔 만든 부분·음성) · done(완성본)
import { make, plan } from './film.js';
import { openSource } from './source.js';
import { box, busyMark, shown, compact, pack, unpack, toText, fromText, newId, pcReady, send, take, look, drop, KEEP } from './jobs.js';

const J = box('ttm-job'), $ = (q) => document.querySelector(q), pct = (v) => Math.round(Math.max(0, Math.min(1, v || 0)) * 100);
/** h: { LS, toast, sheet, closeSheet, esc, mmss, give, ctx(R, src, S, file), text(R, r, q), name(R, ext), title(R), rest(), home() } */
export function Film(h) {
  const { esc, mmss } = h; let M = null, st = 'none', msg = '', frac = 0, err = '', held = false, tok = 0, wl = null, url = '', done = null, poll = 0, R0 = null, SRC = null, mem = null; // st: none run wait(멈춰 둠) stop fail done up(올리는 중) pc take pcfail
  const live = () => ['run', 'up', 'take'].includes(st), save = () => J.put('meta', M).catch((e) => console.warn(e));
  const wake = async (on) => { if (!on) { wl?.release?.().catch(() => {}); wl = null; return; } try { if (!wl || wl.released) wl = await navigator.wakeLock?.request('screen'); } catch {} };
  const set = (s, m = '', f = 0, e = '') => { st = s; msg = m; frac = f; err = e; busyMark(live()); wake(live()); draw(); };
  const say = (m, f) => { msg = m; if (f != null) frac = f; for (const el of document.querySelectorAll('.fj')) { const b = el.querySelector('.bar i'), t = el.querySelector('.fjm'); if (b) b.style.width = frac * 100 + '%'; if (t) t.textContent = line(); } };
  const line = () => `${msg}${frac > 0 && frac < 1 ? ` ${pct(frac)}%` : ''}`;
  const HTML = {
    run: () => ['영상 만드는 중', '앱을 닫거나 다른 앱으로 가면 잠시 멈추고, 다시 열면 하던 자리부터 이어집니다.', [['stop', '멈추기']], 1],
    wait: () => ['영상 만들기를 잠시 멈췄습니다', '지금 하는 일이 끝나 첫 화면으로 돌아가면 이어서 만듭니다.', [], 0],
    stop: () => ['만들던 영상이 있습니다', `${M.f ? `${pct(M.f)}%까지 만들어 두었습니다. ` : ''}만들어 둔 부분은 다시 만들지 않습니다.`, [['go', '이어서 만들기', 1], ['del', '지우기']], 0],
    fail: () => ['영상을 만들지 못했습니다', err, [['go', '이어서 만들기', 1], ['del', '지우기']], 0],
    done: () => ['영상이 완성됐습니다', `길이 ${mmss(done.T)}, ${(done.blob.size / 1e6).toFixed(0)}MB${done.pc ? ', PC에서 만듦' : ''}`, [['view', '보기·저장', 1], ['del', '지우기']], 0],
    up: () => ['PC로 보내는 중', '다 보낼 때까지만 앱을 열어 두세요. 끊기면 다시 열었을 때 이어서 보냅니다.', [['stop', '멈추기']], 1],
    pc: () => ['PC가 영상을 만들고 있습니다', '이제 앱을 완전히 닫아도 됩니다. 나중에 앱을 열면 완성된 영상을 받아 옵니다.', [['del', '그만두기']], 1],
    take: () => ['완성된 영상을 받는 중', '받는 동안만 앱을 열어 두세요.', [], 1],
    pcfail: () => ['PC에 맡기지 못했습니다', err, [['pc', '다시 맡기기', 1], ['go', '휴대폰에서 만들기'], ['del', '지우기']], 0],
  };
  function draw() {
    const el = [$('#filmjob'), $('#fjm')].filter(Boolean); for (const box of el) {
      if (st === 'none') { box.innerHTML = ''; continue; } const [t, s, B, bar] = HTML[st]();
      box.innerHTML = `<div class="fj" data-st="${st}"><b>${t}</b>${M?.name ? `<small>${esc(M.name)}</small>` : ''}${bar ? `<div class="bar"><i style="width:${frac * 100}%"></i></div><p class="fjm" role="status">${esc(line())}</p>` : ''}<p class="hint">${esc(s)}</p>${B.length ? `<div class="fjb">${B.map(([k, n, hot]) => `<button data-fj="${k}" class="${hot ? 'hot' : ''}">${n}</button>`).join('')}</div>` : ''}</div>`;
      box.onclick = (e) => { const b = e.target.closest('[data-fj]'); if (!b) return; const k = b.dataset.fj; if (k === 'del' && !b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = '정말 지울까요?'; setTimeout(() => { if (b.isConnected) { b.classList.remove('arm'); b.textContent = st === 'pc' ? '그만두기' : '지우기'; } }, 3500); return; } ({ stop, go: () => go(true), del, view, pc: () => toPC() })[k](); };
    }
    const fg = $('#fg'), fp = $('#fpc'); for (const b of [fg, fp]) if (b) b.disabled = live() || st === 'pc'; if (fg) fg.textContent = live() || st === 'pc' ? '만드는 중' : '영상 만들기';
  }
  async function wipe() { tok++; clearTimeout(poll); mem = null; R0 = SRC = done = null; if (url) URL.revokeObjectURL(url); url = ''; M = null; await J.clear(() => true).catch(() => {}); }
  async function del() { const p = M?.pc; await wipe(); set('none'); const d = h.LS.get('drive', null); if (p && d) drop(d, p.id); }
  function stop() { tok++; M && (M.halt = 1); save(); set('stop'); h.toast('멈췄습니다. 만들어 둔 부분은 남아 있습니다.'); }

  /** 새 일감을 보관한다. 보관할 자리가 없으면 앱을 켜 둔 동안만 되는 방식으로 이어 간다 */
  async function put(R, file, S, q, me) {
    const same = M && !done && M.id === R.id && JSON.stringify(M.q) === JSON.stringify(q); // 멈췄던 그 영상이면 만든 부분을 그대로 쓴다
    if (!same) await wipe(); else { clearTimeout(poll); } tok = me; R0 = R; SRC = file; if (same) { M.halt = 0; M.tries = 0; M.pc = null; await save(); return; }
    M = { id: R.id, at: Date.now(), q, S, name: h.title(R), tries: 0, f: 0, ms: 0 }; say('이어서 만들 수 있게 보관하는 중입니다.', 0.01);
    try { navigator.storage?.persist?.().catch(() => {}); await J.put('R', R); const sc = plan(R, q), rg = sc.flatMap((s) => s.k === 'clip' ? [[s.a, s.b]] : s.k === 'freeze' ? [[s.t, s.t + 0.2]] : []); rg.push([R.segs[0][0], R.segs[0][0] + 0.3]); SRC = await compact(file, rg); if (me !== tok) return; try { const t = await openSource(SRC); if (t.kind !== 'codecs' && SRC !== file) SRC = file; } catch { SRC = file; } await J.put('src', SRC); await save(); }
    catch (e) { console.warn('일감을 보관하지 못함', e); mem = new Map(); await J.clear(() => true).catch(() => {}); h.toast('저장 공간이 모자라 이어서 만들기를 쓸 수 없습니다. 만드는 동안 앱을 열어 두세요.'); }
  }
  async function start(R, file, S, q) { const me = ++tok; h.rest(); set('run', '준비하는 중입니다.', 0.01); await put(R, file, S, q, me); if (me === tok) await run(me); }
  async function load() { R0 ||= await J.get('R'); SRC ||= await J.get('src'); if (!R0 || !SRC) throw new Error('보관해 둔 자료가 지워졌습니다. 영상을 다시 분석해 주세요.'); }
  async function go(user) { if (!M || live()) return; const me = ++tok; if (user) { M.tries = 0; M.halt = 0; if (M.pc) { const d = h.LS.get('drive', null); if (d) drop(d, M.pc.id); M.pc = null; } } set('run', '이어서 만드는 중입니다.', M.f || 0.01); await run(me); }
  async function run(me) {
    const t0 = Date.now(), dead = () => me !== tok; let src; const clock = () => { M.ms += Date.now() - run.t; run.t = Date.now(); }; run.t = t0;
    const keep = mem ? { get: async (k) => mem.get(k), put: async (k, v) => { mem.set(k, v); }, del: async (k) => { mem.delete(k); } } : J;
    try {
      M.tries = (M.tries || 0) + 1; if (!mem) await save(); await load(); if (dead()) return; h.rest(); const open = () => openSource(SRC, Object.assign(document.createElement('video'), { muted: true, playsInline: true, src: url ||= URL.createObjectURL(SRC) })); src = await open(); if (dead()) return;
      const r = await make({ ...h.ctx(R0, src, M.S, SRC), job: keep, reopen: open, stopped: dead, on: (m, p) => { if (!dead()) say(m, p == null ? null : Math.max(p, p > 0.03 ? 0 : M.f || 0)); }, saved: (f) => { if (dead()) return; M.f = f; M.tries = 0; clock(); if (!mem) save(); } }, M.q); if (dead()) return;
      clock(); await finish({ blob: r.blob, T: r.T, note: r.note, ms: M.ms, text: h.text(R0, r, M.q), file: h.name(R0, 'mp4') });
    } catch (e) { if (dead()) return; console.error(e); set('fail', '', 0, e.message || String(e)); }
  }
  async function finish(d) { done = d; if (url) URL.revokeObjectURL(url); url = ''; M.done = 1; M.f = 1; if (!mem) { try { await J.put('done', d); await save(); await J.clear((k) => k !== 'done' && k !== 'meta'); } catch (e) { console.warn('완성본을 보관하지 못함', e); h.toast('저장 공간이 모자라 완성본을 보관하지 못했습니다. 지금 저장해 주세요.'); } } R0 = SRC = null; set('done'); h.toast('영상이 완성됐습니다.'); if ($('#fjm')) view(); }
  function view() {
    url ||= URL.createObjectURL(done.blob); h.sheet(`<h2>완성된 영상</h2><div class="stage"><video controls playsinline src="${url}"></video></div>${done.note ? `<p class="warn">${esc(done.note)}</p>` : ''}<p class="hint">길이 ${mmss(done.T)}, ${(done.blob.size / 1e6).toFixed(0)}MB, 만드는 데 ${mmss(done.ms / 1000)}.</p><button class="big" id="fsave">영상 저장·공유</button><p class="hint">공유 창에서 ‘비디오 저장’을 누르면 사진 앱에, 유튜브를 누르면 바로 올리기 화면으로 갑니다. 이 완성본은 지우거나 새 영상을 만들 때까지 앱에 남아 있습니다.</p><label><span>유튜브 제목·설명(붙여넣기용)</span><textarea id="ftx" rows="8">${esc(done.text)}</textarea></label><button id="fcp">제목·설명 복사</button><button class="quiet" id="z">닫기</button>`, (c) => {
      const q = (s) => c.querySelector(s); q('#fsave').onclick = () => h.give(new Blob([done.blob], { type: 'video/mp4' }), done.file); q('#z').onclick = h.closeSheet; q('#fcp').onclick = async () => { try { await navigator.clipboard.writeText(q('#ftx').value); h.toast('복사했습니다.'); } catch { q('#ftx').select(); h.toast('길게 눌러 복사해 주세요.'); } };
    });
  }

  /* ---------- PC에 맡기기 ---------- */
  async function toPC(R, file, S, q) {
    const d = h.LS.get('drive', null); if (!d) return h.driveSheet(); const me = ++tok, dead = () => me !== tok; set('up', 'PC 프로그램을 확인하는 중입니다.', 0);
    try {
      if (R) { await put(R, file, S, q, me); if (dead()) return; if (mem) throw new Error('저장 공간이 모자라 보낼 자료를 만들지 못했습니다.'); } else await load();
      if (!M.pc || Date.now() - M.pc.at > KEEP) M.pc = { id: newId(), fids: [], at: Date.now() }; M.halt = 0; await save(); say('PC 프로그램을 확인하는 중입니다.', 0); const rd = await pcReady(d, say, dead); if (dead()) return; if (/nobrowser/.test(rd)) throw new Error('PC에 엣지나 크롬이 없어 탁구 영상을 만들 수 없습니다.');
      const b = pack({ kind: 'tt', v: 1, q: M.q, S: M.S, file: h.name(R0, 'mp4') }, [{ name: 'R', blob: new Blob([toText(R0)]) }, { name: 'src', blob: SRC }]);
      await send(d, b, M.pc, save, (f) => say(`PC로 보내는 중입니다(${Math.round(b.size / 1e6)}MB).`, f), dead); if (dead()) return; M.pc.sent = Date.now(); await save(); set('pc', 'PC가 곧 시작합니다.'); watch(me);
    } catch (e) { if (dead()) return; console.warn(e); set('pcfail', '', 0, e.message || String(e)); }
  }
  /** 맡긴 일이 끝났는지 본다. 화면이 보일 때만, 처음엔 자주 나중엔 드물게 */
  async function watch(me, n = 0) {
    const d = h.LS.get('drive', null); if (me !== tok || !d) return; clearTimeout(poll); await shown(); if (me !== tok) return; const next = () => { if (me === tok) poll = setTimeout(() => watch(me, n + 1), n < 60 ? 5000 : 15000); };
    try {
      const { job: j, off } = await look(d, M.pc.id); if (me !== tok) return; if (!j) { M.pc = null; await save(); return set('pcfail', '', 0, '맡긴 영상이 없어졌습니다(하루가 지났거나 다른 곳에서 지움).'); }
      if (j.st === 'fail') { drop(d, M.pc.id); M.pc = null; await save(); return set('pcfail', '', 0, j.text || 'PC가 영상을 만들지 못했습니다.'); }
      if (j.st === 'done') { set('take', '받는 중입니다.', 0); const r = await take(d, M.pc.id, j, (f) => say('받는 중입니다.', f), () => me !== tok), x = r.head; if (me !== tok) return; const id = M.pc.id; await finish({ blob: new Blob([r.files.film], { type: 'video/mp4' }), T: x.T, note: x.note || '', ms: x.ms || 0, text: x.text || '', file: x.file || '탁구.mp4', pc: 1 }); drop(d, id); return; }
      if (st !== 'pc') set('pc'); say(j.st === 'wait' && off ? 'PC 프로그램이 꺼져 있습니다. PC에서 run_studio.bat을 켜면 시작합니다.' : j.st === 'wait' ? 'PC가 곧 시작합니다.' : j.text || 'PC가 만드는 중입니다.', j.st === 'wait' ? 0 : j.frac || 0.01); next();
    } catch (e) { if (me !== tok) return; if (st === 'take') set('pc'); if (e.code === 'key') return set('pcfail', '', 0, e.message); say(e.message, null); next(); }
  }
  async function boot() {
    try { M = await J.get('meta') || null; } catch { return; } if (!M) return draw(); const me = ++tok;
    if (M.done) { done = await J.get('done').catch(() => null); if (!done) return del(); return set('done'); }
    if (M.pc?.sent) { set('pc', '확인하는 중입니다.'); return watch(me); }
    if (M.halt || M.tries >= 3) return set('stop'); // 세 번 거푸 도중에 꺼졌으면 저절로 시작하지 않는다
    if (held) return set('wait'); if (M.pc) return toPC(); await shown(); if (me === tok) go(false);
  }
  /** 분석·카메라처럼 휴대폰을 많이 쓰는 일을 할 때는 쉬었다가 끝나면 잇는다 */
  function hold(on) { if (on === held) return; held = on; if (on && st === 'run') { tok++; M.tries = 0; if (!mem) save(); set('wait'); } else if (!on && st === 'wait') go(false); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && live()) wake(true); });
  return { start, toPC, boot, draw, hold, live, get st() { return st; }, get job() { return M; }, get done() { return done; }, get err() { return err; } };
}

/** PC 프로그램이 화면 없는 브라우저로 여는 쪽(?pcfilm=1): 맡은 일감을 받아 만들고 돌려준다. 주소·암호는 이 PC 안에서만 쓰인다 */
export async function pcPage(h) {
  const k = new URLSearchParams(location.search).get('k'), U = (p) => `/job/${p}?k=${k}`, tell = (o) => fetch(U('say'), { method: 'POST', body: JSON.stringify(o) }).catch(() => {}); let at = 0;
  try {
    try { const F = new FontFace('Pretendard', `url(${U('font')})`, { weight: '45 920' }); await F.load(); document.fonts.add(F); } catch (e) { console.warn('글꼴', e); }
    const o = await (await fetch(U('head'))).json(), R = fromText(await (await fetch(U('R'))).text()), file = await (await fetch(U('src'))).blob(), open = () => openSource(file), src = await open(), t0 = Date.now(); if (src.kind !== 'codecs') throw new Error('PC의 브라우저가 이 영상을 읽지 못합니다.');
    const r = await make({ ...h.ctx(R, src, o.S, file), reopen: open, stopped: () => false, on: (m, p) => { if (Date.now() - at > 1500) { at = Date.now(); tell({ m, p }); } } }, o.q);
    const n = 8 << 20; for (let i = 0; i * n < r.blob.size; i++) { const a = await fetch(U('film') + '&i=' + i, { method: 'POST', body: r.blob.slice(i * n, (i + 1) * n) }); if (!a.ok) throw new Error('저장 실패'); }
    await tell({ done: { T: r.T, note: r.note || '', audio: r.audio || '', size: r.blob.size, ms: Date.now() - t0, text: h.text(R, r, o.q), file: o.file } });
  } catch (e) { console.error(e); await tell({ fail: e.message || String(e) }); }
}
