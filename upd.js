// 웹앱 스스로 업그레이드(탁구·골프 캐디·스윙 레슨이 같이 쓴다). 새 버전은 서비스 워커가 뒤에서 다 받아 두고, 여기서는 하던 일이 없을 때만 바꾼다.
// 오래 걸리는 일은 시작할 때 window.__busy.add('이름'), 끝나면(실패·취소도) delete('이름'). 비어 있지 않으면 절대 바꾸지 않는다.
// UPD.start({ busy, idle, calm, ask, warn, toast, box, ver, cache }): idle = 다시 읽어도 잃는 것이 없는 화면, calm = 그중 쓰는 도중에 바꿔도 되는 화면(홈), ask = '지금 바꾸기' 띠를 보여도 되는 화면
(function () {
  const BUSY = window.__busy ||= new Set(), KEY = 'upd_done', now = () => performance.now();
  let o = {}, reg = null, wait = null, going = false, same = false, last = -1e9, seen = now(), touch = -1e9, later = 0, bar = null, held = 0;
  const yes = (f, d) => { try { return f ? !!f() : d; } catch (e) { return d; } }, busy = () => BUSY.size > 0 || yes(o.busy, false);
  const talking = () => yes(() => window.CHAT?.isOpen?.(), false) || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) { return null; } };
  function hide() { bar?.remove(); bar = null; }
  function show() {
    if (bar) return; const css = 'font:600 14px/1.35 inherit;border:0;border-radius:10px;min-height:44px;padding:0 14px;cursor:pointer;';
    bar = document.createElement('div'); bar.id = 'updBar'; bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;z-index:900;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 60px);max-width:480px;margin:0 auto;display:flex;gap:8px;align-items:center;padding:8px 8px 8px 14px;border-radius:14px;background:#0f1d3a;color:#eef4ff;border:1px solid #35507f;box-shadow:0 8px 26px rgba(0,0,0,.45);font-size:14px;line-height:1.35';
    const t = document.createElement('span'), a = document.createElement('button'), b = document.createElement('button'), w = o.warn && o.warn(); t.style.cssText = 'flex:1;min-width:0';
    t.textContent = '새 버전이 준비됐습니다.' + (w ? ' ' + w : ''); a.textContent = '지금 바꾸기'; a.style.cssText = css + 'background:#ff8a1f;color:#1b0e00;flex:none'; b.textContent = '나중에'; b.style.cssText = css + 'background:transparent;color:#b9c8e6;padding:0 8px;flex:none';
    a.onclick = () => { if (busy()) return hide(); go(); }; b.onclick = () => { later = now() + 30 * 60e3; hide(); }; bar.append(t, a, b); (o.box?.() || document.body).append(bar);
  }
  function go() { // 기다리던 새 버전으로 바꾼다. 바뀌면 controllerchange가 와서 화면을 다시 읽는다
    const w = reg?.waiting; if (!w || going) return; going = true; hide(); if (!same) ss(KEY, '1'); w.postMessage('go'); setTimeout(() => { if (going) { going = false; ss(KEY, null); held = now() + 60e3; } }, 8000);
  }
  function look() {
    if (!wait || going) return; if (!reg.waiting) { wait = null; return hide(); }
    if (busy() || document.hidden) return hide(); if (now() < held) return;
    if (same) return go(); // 화면은 이미 새것(인터넷에서 바로 읽은 캐디 화면): 캐시만 바꾸고 다시 읽지 않는다
    const ok = yes(o.idle, false) && !talking(), fresh = now() - seen < 12000 && touch < seen, quiet = now() - touch > 4000;
    if (ok && (fresh || (quiet && yes(o.calm, false)))) return go();
    if (now() > later && yes(o.ask || o.idle, false) && !talking()) show(); else hide();
  }
  async function ready(w) { if (!navigator.serviceWorker.controller) return; if (o.ver) try { same = await caches.has(o.cache + o.ver) && await newest() === o.ver; } catch (e) { same = false; } wait = w; look(); }
  const newest = async () => (await (await fetch('ver.json?t=' + Date.now(), { cache: 'no-store' })).json()).app;
  function watch() { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); }); }
  function check(force) { if (!reg || !navigator.onLine || document.hidden || (!force && now() - last < 60e3)) return; last = now(); reg.update().catch(() => {}); }
  async function start(opt) {
    o = opt || {}; if (!('serviceWorker' in navigator)) return null;
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touch = now(); }, { capture: true, passive: true });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!going) return; going = false; wait = null; if (same) { same = false; return; } location.reload(); });
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'upd-others') { going = false; ss(KEY, null); held = now() + 60e3; } });
    if (ss(KEY)) { ss(KEY, null); setTimeout(() => o.toast?.('새 버전으로 바뀌었습니다.'), 900); }
    try { reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); } catch (e) { console.warn(e); return null; }
    last = now(); reg.addEventListener('updatefound', watch); watch(); if (reg.waiting) ready(reg.waiting);
    document.addEventListener('visibilitychange', () => { if (document.hidden) return hide(); seen = now(); check(); look(); }); addEventListener('online', () => check()); addEventListener('pageshow', (e) => { if (e.persisted) { seen = now(); check(); } });
    setInterval(() => check(), 10 * 60e3); setInterval(look, 2000); return reg;
  }
  /** 메뉴에 보일 '0.34.0 · 12월 29일 12:10' */
  async function label() { try { const v = await (await fetch('ver.json')).json(), m = /^\d+-(\d+)-(\d+) (.+)$/.exec(v.at || ''); return [v.ver, m ? `${+m[1]}월 ${+m[2]}일 ${m[3]}` : ''].filter(Boolean).join(' · '); } catch (e) { return ''; } }
  window.UPD = { start, label, check: () => check(true), waiting: () => !!wait };
})();
