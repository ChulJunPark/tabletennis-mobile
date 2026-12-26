// 유튜브 링크로 분석: 휴대폰 브라우저는 유튜브 영상 파일을 직접 받을 수 없어(유튜브가 다른 사이트의 읽기를 막는다),
// 링크를 내 구글 드라이브 스크립트에 맡기면 켜져 있는 PC 프로그램이 받아 조각으로 올려 주고, 여기서 조각을 받아 붙인다.
const RE = /^https?:\/\/(www\.|m\.|music\.)?(youtube\.com\/(watch\?|shorts\/|live\/|embed\/)|youtu\.be\/)[\w\-?&=%./#:+~]+$/;
export const ytUrl = (s) => { const m = /https?:\/\/[^\s<>"']+/.exec(String(s || '')); return m && RE.test(m[0]) ? m[0] : ''; }; // 공유 글에 섞인 말은 버리고 주소만
export function ytTime(s) { // '12:30', '1:02:03', '12.30', '12분 30초' → 초. 숫자 하나는 분으로 읽는다. 못 읽으면 NaN, 비었으면 0
  const n = (String(s || '').match(/\d+/g) || []).map(Number); if (!String(s || '').trim()) return 0; if (!n.length || n.length > 3) return NaN;
  return n.length === 1 ? n[0] * 60 : n.length === 2 ? n[0] * 60 + n[1] : n[0] * 3600 + n[1] * 60 + n[2];
}
export function ytStart(u) { // 링크에 붙은 시작 시각(t=754, t=12m34s)
  const m = /[?&#](?:t|start)=([0-9hms]+)/.exec(u || ''); if (!m) return 0; if (/^\d+$/.test(m[1])) return +m[1];
  const q = /(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/.exec(m[1]); return (+q[1] || 0) * 3600 + (+q[2] || 0) * 60 + (+q[3] || 0);
}
const clock = (t) => { t = Math.max(0, Math.round(t)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
const ago = (ms) => ms < 90e3 ? Math.round(ms / 1e3) + '초' : ms < 5400e3 ? Math.round(ms / 60e3) + '분' : Math.round(ms / 3600e3) + '시간';
const OLD = '드라이브 연결 스크립트가 예전 것이라 유튜브 링크를 맡길 수 없습니다. PC 프로그램의 ‘휴대폰 탁구 앱’ 화면에서 ‘유튜브 링크로 분석’ 안내대로 스크립트를 새로 붙여 넣고 새 버전으로 배포해 주세요(한 번만 하면 됩니다).';
async function call(d, yt, tries = 1) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(d.u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: d.k, yt }), redirect: 'follow', credentials: 'omit', cache: 'no-store' });
      if (!r.ok) throw new Error('드라이브 응답 ' + r.status);
      let j; try { j = await r.json(); } catch { throw new Error('드라이브 스크립트의 답을 읽지 못했습니다. 배포할 때 액세스 권한이 "모든 사용자"여야 합니다.'); }
      if (!j.ok) throw Object.assign(new Error(j.error === 'key' ? '연결 암호가 다릅니다. PC에서 연결 코드를 다시 받아 주세요.' : j.error === 'size' || j.error === 'op' ? OLD : '드라이브 스크립트 오류: ' + j.error), { code: j.error || 'fail' });
      return j;
    } catch (e) { if (e.code || k + 1 >= tries) throw e; await new Promise((r) => setTimeout(r, 1500 * (k + 1))); }
  }
}
const bytes = (b64) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64); const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => 'abcdefghijklmnopqrstuvwxyz0123456789'[v % 36]).join('');
export async function ytTake(d, job, on, alive = () => true) { // 조각을 셋씩 받아 차례대로 붙인다
  const n = job.n, parts = new Array(n); let next = 0, got = 0;
  const one = async () => { while (next < n && alive()) { const i = next++; parts[i] = new Blob([bytes((await call(d, { op: 'get', id: job.id, i }, 4)).b64)]); on(++got, n); } };
  await Promise.all([one(), one(), one()]); if (!alive()) return null;
  const f = new File(parts, (String(job.title || '유튜브 영상').replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 60) || '유튜브 영상') + '.mp4', { type: 'video/mp4' });
  if (job.size && f.size !== job.size) throw new Error('받은 영상 크기가 맞지 않습니다. 다시 맡겨 주세요.');
  return f;
}
const bar = (f) => `<div class="bar"><i style="width:${Math.round(Math.max(0, Math.min(1, f || 0)) * 100)}%"></i></div>`;
// c: { drive(), LS, sheet, closeSheet, esc, driveSheet, open(file, meta), busy() }
export function ytHome(c, el) { // 첫 화면: 맡겨 둔 영상이 있으면 이어 받기
  const j = c.LS.get('yt', null); el.innerHTML = j && c.drive() ? `<button class="big pick" id="ytGo"><svg class="ic" aria-hidden="true"><use href="#i-square-play"/></svg><span>맡겨 둔 유튜브 영상 이어 받기<small>${j.k === 'lesson' ? '레슨' : j.k === 'match' ? '경기 영상' : '유튜브 링크'}</small></span></button>` : '';
  const b = el.querySelector('#ytGo'); if (b) b.onclick = () => ytSheet(c);
}
export function ytSheet(c, keep) {
  const d = c.drive(), E = c.esc;
  if (!d) return c.sheet('<h2>유튜브 링크로 분석</h2><p>휴대폰은 유튜브 영상을 직접 받을 수 없어, 켜져 있는 PC 프로그램이 대신 받아 내 구글 드라이브를 거쳐 넘겨 줍니다. 먼저 구글 드라이브 연결이 필요합니다. PC 프로그램의 ‘휴대폰 탁구 앱’ 화면에서 연결 QR을 찍거나 연결 코드를 넣어 주세요.</p><button class="big" id="c">드라이브 연결</button>', (x) => { x.querySelector('#c').onclick = c.driveSheet; });
  const job = c.LS.get('yt', null); if (job) return wait(c, d, job);
  const v = keep || c.LS.get('ytf', {});
  c.sheet(`<h2>유튜브 링크로 분석</h2><p class="hint">켜져 있는 PC 프로그램이 영상을 대신 받아 내 구글 드라이브를 거쳐 이 휴대폰으로 넘겨 줍니다. PC에서 run_studio.bat이 켜져 있어야 합니다.</p>
    <textarea id="yu" rows="2" placeholder="유튜브 링크 붙여넣기" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="유튜브 링크">${E(keep?.url || '')}</textarea><button id="yp">붙여넣기</button>
    <div class="names"><label><span>여기부터(분:초)</span><input id="ya" autocomplete="off" placeholder="예: 12:30" value="${E(keep?.ta || '')}"></label><label><span>여기까지(분:초)</span><input id="yb" autocomplete="off" placeholder="예: 15:00" value="${E(keep?.tb || '')}"></label></div>
    <div class="seg" id="yh"><button data-v="1080" class="${v.h === 720 ? '' : 'on'}">1080p(정확)</button><button data-v="720" class="${v.h === 720 ? 'on' : ''}">720p(빠름)</button></div>
    <p class="hint">구간을 비우면 처음부터 10분까지 받습니다. 긴 경기는 보고 싶은 부분의 시각을 적어 주세요. 1080p는 3분에 60~120MB쯤이라 와이파이를 권합니다.</p>
    <button class="big" id="yg">PC에 맡기기</button><p id="ym" class="warn" role="status"></p>`, (x) => {
    const q = (s) => x.querySelector(s), msg = (t) => { q('#ym').textContent = t; };
    const took = () => { const u = ytUrl(q('#yu').value), t = ytStart(u); if (u && t && !q('#ya').value.trim()) q('#ya').value = clock(t); };
    q('#yu').onchange = took; q('#yu').onpaste = () => setTimeout(took, 0);
    q('#yp').onclick = async () => { try { const t = await navigator.clipboard.readText(); if (t) { q('#yu').value = t.trim(); took(); } } catch { msg('붙여넣기 권한이 없습니다. 칸을 길게 눌러 붙여 넣어 주세요.'); } };
    q('#yh').onclick = (e) => { if (e.target.dataset.v) x.querySelectorAll('#yh button').forEach((b) => b.classList.toggle('on', b === e.target)); };
    q('#yg').onclick = async () => {
      const url = ytUrl(q('#yu').value), ta = q('#ya').value.trim(), tb = q('#yb').value.trim(), a = ytTime(ta), b = ytTime(tb), h = +x.querySelector('#yh .on').dataset.v;
      if (!url) return msg('유튜브 영상 링크를 넣어 주세요. 예: https://youtu.be/… 또는 https://www.youtube.com/watch?v=…');
      if (Number.isNaN(a) || Number.isNaN(b)) return msg('시각은 12:30처럼 분:초로 적어 주세요.');
      if (b && b <= a) return msg('‘여기까지’가 ‘여기부터’보다 뒤여야 합니다.');
      const j = { id: newId(), url, a, b, h, ta, tb, at: Date.now(), k: c.kind?.() }; q('#yg').disabled = true; msg('PC에 맡기는 중입니다…');
      try { await call(d, { op: 'ask', id: j.id, url, a, b, h }, 2); c.LS.set('ytf', { h }); c.LS.set('yt', j); c.ytHome?.(); wait(c, d, j); } catch (e) { msg(e.message === 'Failed to fetch' || e.message === 'Load failed' ? '드라이브 스크립트에 연결하지 못했습니다. 인터넷을 확인해 주세요.' : e.message); q('#yg').disabled = false; }
    };
  });
}
function wait(c, d, job) {
  const E = c.esc, me = 'yw' + job.id; let wl = null, taking = false, fails = 0, timer = 0;
  c.sheet(`<div id="${me}"><h2>유튜브 영상 받는 중</h2><p id="ys">PC에 맡겼습니다.</p><div id="yq">${bar(0)}</div><p class="hint" id="yn">이 창을 닫아도 PC는 계속 받습니다. 첫 화면의 ‘맡겨 둔 유튜브 영상 이어 받기’로 다시 열 수 있습니다.</p><button id="yx">그만두기</button></div>`, (x) => {
    const alive = () => !!document.getElementById(me) && !document.getElementById('sheet').hidden, q = (s) => x.querySelector(s);
    const show = (t, f) => { if (!alive()) return; q('#ys').textContent = t; q('#yq').innerHTML = f == null ? '' : bar(f); };
    const end = () => { clearTimeout(timer); try { wl?.release(); } catch {} };
    const again = (t, keep) => { end(); c.LS.set('yt', null); c.ytHome?.(); if (!alive()) return; q('#ys').textContent = t; q('#yq').innerHTML = ''; q('#yn').textContent = ''; q('#yx').textContent = '다시 맡기기'; q('#yx').onclick = () => ytSheet(c, keep ? job : null); };
    q('#yx').onclick = () => { end(); c.LS.set('yt', null); call(d, { op: 'drop', id: job.id }).catch(() => {}); c.ytHome?.(); ytSheet(c, job); };
    navigator.wakeLock?.request('screen').then((w) => { wl = w; if (!alive()) end(); }).catch(() => {});
    const tick = async () => {
      if (!alive()) return end(); let r;
      try { r = await call(d, { op: 'look', id: job.id }); fails = 0; } catch (e) { if (e.code) return again(e.message, true); if (++fails > 3) show('드라이브 스크립트에 연결하지 못하고 있습니다. 인터넷을 확인해 주세요.', null); timer = setTimeout(tick, 4000); return; }
      if (!alive()) return end(); const j = r.job;
      if (!j) return again('맡긴 영상이 없어졌습니다(하루가 지났거나 다른 곳에서 지움). 다시 맡겨 주세요.', true);
      if (j.st === 'fail') { call(d, { op: 'drop', id: job.id }).catch(() => {}); return again(j.text || 'PC가 영상을 받지 못했습니다.', true); }
      if (j.st === 'done') { if (!taking) { taking = true; take(j); } return; }
      if (j.st === 'wait') { const dt = r.now - (r.pc || 0); show(!r.pc ? 'PC 프로그램이 아직 한 번도 확인하지 않았습니다. PC에서 run_studio.bat을 켜 주세요. 켜면 알아서 받기 시작합니다.' : dt > 45e3 ? `PC 프로그램이 꺼져 있는 것 같습니다(마지막 확인 ${ago(dt)} 전). PC에서 run_studio.bat을 켜면 알아서 받기 시작합니다.` : 'PC가 곧 받기 시작합니다.', null); }
      else show(`${j.text || 'PC가 준비하는 중'}${j.frac > 0 && j.frac < 1 ? ' ' + Math.round(j.frac * 100) + '%' : ''}`, j.frac || 0);
      timer = setTimeout(tick, j.st === 'wait' ? 3500 : 2500);
    };
    const take = async (j) => {
      try {
        show(`휴대폰으로 받는 중 0/${j.n}`, 0); const f = await ytTake(d, j, (i, n) => show(`휴대폰으로 받는 중 ${i}/${n} (${Math.round(j.size / 1e6)}MB)`, i / n), alive);
        if (!f) return end(); end(); c.LS.set('yt', null); call(d, { op: 'drop', id: job.id }).catch(() => {}); c.closeSheet(); c.ytHome?.();
        c.open(f, { url: job.url, title: j.title || '', from: j.from || 0, dur: j.dur || 0, cut: !!j.cut, h: job.h, k: job.k });
      } catch (e) { taking = false; if (!alive()) return end(); show((e.message === 'Failed to fetch' || e.message === 'Load failed' ? '받다가 연결이 끊겼습니다.' : e.message) + ' 잠시 뒤 다시 받습니다.', null); timer = setTimeout(tick, 5000); }
    };
    tick();
  });
}
