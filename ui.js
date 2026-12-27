/* 휴대폰 앱 공통 움직임 (탁구·골프 캐디·스윙 레슨이 같은 파일을 쓴다).
   움직임 참고: Open UI(github.com/21ar/open-ui) 사례와 open-ui-animations 스킬(MIT). 코드는 새로 썼다.
   규칙: 누른 자리에서 이어지게, 빠르게 다시 누르면 마지막 것만, '움직임 줄이기'를 켜면 바로 바뀐다. */
(() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), root = document.documentElement, EASE = 'cubic-bezier(.2,.8,.2,1)';
  const still = () => calm.matches, turned = () => root.classList.contains('turned');
  let cur = null, named = [];
  const clear = () => { for (const e of named) e.style.viewTransitionName = ''; named = []; };
  const name = (e) => { if (e) { e.style.viewTransitionName = 'panel'; named.push(e); } };
  /** 누른 것(from)이 다음 화면의 자리(to)로 커진다. 지원하지 않는 휴대폰에서는 바로 바뀐다 */
  function vt(change, from, to) {
    if (!document.startViewTransition || still() || turned() || document.hidden) { change(); return; }
    cur?.skipTransition(); clear(); name(from?.());
    let t; try { t = cur = document.startViewTransition(() => { clear(); change(); name(to?.()); }); } catch { clear(); change(); return; }
    t.ready?.catch(() => {}); t.updateCallbackDone?.catch((e) => console.error(e)); t.finished.catch(() => {}).finally(() => { if (cur === t) { cur = null; clear(); } });
  }

  /* 고른 칸 바탕이 옆으로 미끄러진다: .seg와 .tabs. 요소를 더하지 않고 CSS 변수만 바꾼다 */
  const Q = '.seg,.tabs', seen = new WeakSet(), wait = new Set(); let raf = 0;
  const place = (g) => { const b = g.querySelector(':scope>.on'); if (!b || !b.offsetWidth) { g.classList.remove('slid'); return; } g.style.setProperty('--tx', b.offsetLeft + 'px'); g.style.setProperty('--ty', b.offsetTop + 'px'); g.style.setProperty('--tw', b.offsetWidth + 'px'); g.style.setProperty('--th', b.offsetHeight + 'px'); if (!g.classList.contains('slid')) { g.classList.add('slid', 'new'); requestAnimationFrame(() => requestAnimationFrame(() => g.classList.remove('new'))); } };
  const ro = window.ResizeObserver && new ResizeObserver((l) => { for (const e of l) ask(e.target); });
  const ask = (g) => { if (!seen.has(g)) { seen.add(g); ro?.observe(g); } wait.add(g); raf ||= requestAnimationFrame(() => { raf = 0; for (const x of wait) if (x.isConnected) place(x); wait.clear(); }); };
  const scan = (n) => { if (n.nodeType !== 1) return; if (n.matches(Q)) ask(n); n.querySelectorAll(Q).forEach(ask); };
  new MutationObserver((l) => { for (const m of l) { if (m.type === 'attributes') { const p = m.target.parentElement; if (p?.matches(Q)) ask(p); } else { const g = m.target.closest?.(Q); if (g) ask(g); m.addedNodes.forEach(scan); } } }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  scan(root);

  /** 숫자가 0에서 올라온다. 글자가 섞인 값(예: 11 : 7)은 그대로 둔다 */
  function count(list, ms = 620) {
    if (still()) return; for (const e of list) { const m = /^(\d+(?:\.(\d+))?)(\D{0,4})$/.exec(e.textContent.trim()); if (!m || e.children.length) continue; const v = +m[1], d = m[2]?.length || 0, end = e.textContent, t0 = performance.now(); if (!v) continue;
      const f = (t) => { if (!e.isConnected) return; const u = Math.min(1, (t - t0) / ms), k = 1 - (1 - u) ** 4; e.textContent = u < 1 ? (v * k).toFixed(d) + m[3] : end; if (u < 1) requestAnimationFrame(f); }; f(t0); }
  }
  /** 숫자가 크게 바뀔 때만 굴러서 바뀐다(거리판). 마지막으로 부른 값이 남는다 */
  function roll(e, v) { const to = Number(v), from = Number(e.textContent); cancelAnimationFrame(e._r); if (still() || v === '' || !Number.isFinite(to) || !Number.isFinite(from) || Math.abs(to - from) < 8 || document.hidden) { e.textContent = v; return; } const t0 = performance.now(), f = (t) => { const u = Math.max(0, Math.min(1, (t - t0) / 420)); e.textContent = Math.round(from + (to - from) * (1 - (1 - u) ** 3)); if (u < 1) e._r = requestAnimationFrame(f); }; e._r = requestAnimationFrame(f); }
  /** 내용이 바뀐 방향(-1 왼쪽, 1 오른쪽)에서 들어온다 */
  function swap(e, dir = 0) { if (still() || !e?.animate) return; e.getAnimations().forEach((a) => a.cancel()); e.animate([{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); }

  /** 아래에서 올라오는 창: 끌어내려 닫기, 닫히는 움직임, 초점 가두기와 되돌리기.
      box 전체 창, card 움직이는 판, dim 어두운 바탕(따로 있으면), hide 실제로 숨기는 함수 */
  function sheet({ box, card, dim, hide, isOpen, start }) {
    let an = null, back = null, token = 0; const shade = dim || box, H = () => card.offsetHeight + 24;
    const stop = () => { an?.forEach((a) => a.cancel()); an = null; card.style.transform = ''; if (shade !== card) shade.style.opacity = ''; };
    const api = {
      open() { token++; stop(); const a = document.activeElement; if (a && !card.contains(a) && a !== document.body) back = a; if (!card.hasAttribute('tabindex')) card.tabIndex = -1; card.focus({ preventScroll: true });
        if (!still() && !turned()) an = [card.animate([{ transform: `translateY(${H()}px)` }, { transform: 'none' }], { duration: 380, easing: EASE }), ...(dim ? [] : [box.animate([{ backgroundColor: 'rgba(2,6,18,0)' }, {}], { duration: 220 })])]; },
      close(from = 0, v = 0) { const k = ++token, done = () => { if (k !== token) return; stop(); hide(); if (back?.isConnected && back.offsetParent) back.focus({ preventScroll: true }); back = null; }; if (!isOpen()) return; start?.(); if (still() || turned() || !card.animate) return done();
        an?.forEach((a) => a.cancel()); const ms = Math.max(140, Math.min(260, v > 0.3 ? (H() - from) / v : 240)); an = [card.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${H()}px)` }], { duration: ms, easing: v > 0.3 ? 'linear' : 'cubic-bezier(.4,0,1,1)', fill: 'forwards' })]; if (!dim) an.push(box.animate([{}, { backgroundColor: 'rgba(2,6,18,0)' }], { duration: ms, fill: 'forwards' })); an[0].onfinish = done; setTimeout(done, ms + 120); },
    };
    let y0 = 0, x0 = 0, dy = 0, on = 0, last = 0, lt = 0, v = 0;
    card.addEventListener('touchstart', (e) => { on = 0; if (e.touches.length > 1 || turned() || e.target.closest('input,select,textarea,canvas')) return; const t = e.touches[0]; y0 = last = t.clientY; x0 = t.clientX; lt = e.timeStamp; dy = v = 0; let p = e.target, top = true; for (; p && p !== card.parentNode; p = p.parentNode) if (p.scrollTop > 0) top = false; on = top ? 1 : 0; }, { passive: true });
    card.addEventListener('touchmove', (e) => { if (!on) return; const t = e.touches[0], d = t.clientY - y0; if (on === 1) { if (Math.abs(d) < 8 && Math.abs(t.clientX - x0) < 8) return; if (d < 8 || Math.abs(t.clientX - x0) > d) { on = 0; return; } on = 2; y0 = t.clientY; an?.forEach((a) => a.cancel()); } if (e.cancelable) e.preventDefault(); dy = Math.max(0, t.clientY - y0); if (e.timeStamp > lt) v = 0.6 * v + 0.4 * (t.clientY - last) / (e.timeStamp - lt); last = t.clientY; lt = e.timeStamp; card.style.transform = `translateY(${dy}px)`; }, { passive: false });
    const up = () => { if (on !== 2) { on = 0; return; } on = 0; const d = dy; card.style.transform = ''; if (d > Math.min(140, H() * 0.35) || (v > 0.55 && d > 24)) api.close(d, v); else if (!still()) an = [card.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: EASE })]; };
    card.addEventListener('touchend', up); card.addEventListener('touchcancel', () => { v = 0; dy = Math.min(dy, 20); up(); });
    document.addEventListener('keydown', (e) => { if (!isOpen()) return; if (e.key === 'Escape') { e.preventDefault(); api.close(); } else if (e.key === 'Tab') { const f = [...card.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent); if (!f.length) return; const a = document.activeElement, out = !card.contains(a); if (e.shiftKey ? a === f[0] || a === card || out : a === f[f.length - 1] || out) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } });
    return api;
  }
  root.classList.add('ui'); window.UI = { vt, count, roll, swap, sheet, still, place: ask };
})();
