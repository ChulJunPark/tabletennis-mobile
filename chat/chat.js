/* AI 비서 화면: PC 프로그램과 휴대폰 탁구·골프 앱이 같이 쓴다. 자동화(1층)·발주(2층) 프로그램의 비서와 같은 순서로 답한다.
   질문 → 찾은 기록·자료를 바로 보여 줌 → Claude와 내 PC AI의 답이 나란히 채워짐 → 어느 답이 나은지 고르거나 올바른 답을 직접 적음
   - PC: 이 파일이 스스로 켜진다(아래 PC 부분, 서버는 sportcore/chatbot.py). shell.js 다음에 불러야 한다.
   - 휴대폰: local.js가 CHAT.mount(host)로 켠다. host = { app, root, sport(), view(), api:{state,ask(질문,장면),scene,turn,set,retry,rate,note,noteOff,clear}, go, goName, ex, fab, connect }
   - 장면 묻기: scene.js가 영상에서 장면을 뽑고, 여기서는 장면함과 '보낼 때마다 확인' 줄을 그린다. 화면의 [data-askscene] 단추도 여기로 온다.
   - 이름이 겹치지 않게 전부 즉시 실행 함수 안에 두고, 밖에는 window.CHAT 하나만 낸다. */
(function () {
  'use strict';
  const E = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const HERE = (document.currentScript && document.currentScript.src) || '';
  const NAME = { claude: 'Claude', local: '내 PC AI' }, KO = { tt: '탁구', golf: '골프' };
  const P = { pic: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>', x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', send: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>', set: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>', trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    go: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', chat: '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 9h10"/><path d="M7 13h6"/>', redo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>', pen: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>' };
  const ic = (k) => `<svg class="cb-ic" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
  /* 비서 얼굴: 탁구면 라켓을 든 탁구공, 골프면 깃발을 든 골프공 */
  function face(sp) {
    const eyes = '<g class="cb-eye"><ellipse cx="27" cy="31" rx="3.1" ry="4.2"/><ellipse cx="41" cy="31" rx="3.1" ry="4.2"/><circle cx="28.1" cy="29.4" r="1.1" fill="#fff"/><circle cx="42.1" cy="29.4" r="1.1" fill="#fff"/></g><path class="cb-mouth" d="M29 39.5q5 4.6 10 0" fill="none" stroke="#2a1500" stroke-width="2.4" stroke-linecap="round"/>';
    const tt = '<g class="cb-hand"><path d="m55 53 7 9" stroke="#b87840" stroke-width="5.5" stroke-linecap="round"/><ellipse cx="50" cy="45" rx="10.5" ry="12.5" transform="rotate(-38 50 45)" fill="#d8323f"/><path d="M42.6 53.6q8 .5 14.6-6.4" stroke="#8d1723" stroke-width="2.4" fill="none"/></g>';
    const go = '<g class="cb-hand"><path d="M56 66V26" stroke="#dfe8ee" stroke-width="2.8" stroke-linecap="round"/><path d="M57 26.5 71 32l-14 6z" fill="#ff5d3c"/></g>';
    const dots = [[20, 20], [28, 15], [37, 14], [46, 19], [15, 29], [16, 39], [52, 27], [22, 47], [31, 51], [41, 51], [53, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7"/>`).join('');
    return `<svg viewBox="0 0 74 74" class="cb-face" aria-hidden="true"><ellipse class="cb-shade" cx="34" cy="69" rx="19" ry="3.2"/><g class="cb-body"><circle cx="34" cy="34" r="25" fill="${sp === 'golf' ? '#f4f7fa' : '#ff9f35'}"/><path d="M12.5 21.3A25 25 0 0 1 55.5 21.3 30 30 0 0 0 12.5 21.3Z" fill="#fff" opacity=".45"/>${sp === 'golf' ? `<g fill="#c5d0da">${dots}</g>` : '<path d="M9.6 38.5q24 9 48.800 0" fill="none" stroke="#e07a10" stroke-width="1.3" opacity=".55"/>'}${eyes}${sp === 'golf' ? go : tt}</g></svg>`;
  }
  function md(text) {        // 굵게 · 목록 · [단추 이름]만 꾸미고 나머지는 글자 그대로
    const out = []; let list = '';
    const inl = (s) => E(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]\n]{1,24})\]/g, '<span class="cb-key">$1</span>');
    String(text).split(/\n+/).forEach((ln) => {
      const m = /^\s*(?:(\d+)[.)]|[-*•])\s+(.*)/.exec(ln), k = m ? (m[1] ? 'ol' : 'ul') : '';
      if (k !== list) { if (list) out.push(`</${list}>`); if (k) out.push(k === 'ol' ? `<ol start="${m[1]}">` : '<ul>'); list = k; }
      if (m) out.push(`<li>${inl(m[2])}</li>`); else if (ln.trim()) out.push(`<p>${inl(ln.replace(/^#+\s*/, ''))}</p>`);
    });
    if (list) out.push(`</${list}>`);
    return out.join('');
  }

  function mount(host) {
    let st = null, turns = [], more = false, noteFor = null, panel = null, polling = false, sureClear = 0;
    let tray = null, blur = true, sure = '', big = -1, busyPic = false;       // 장면함, 얼굴 가리기, 확인을 기다리는 질문, 크게 보는 장면
    const api = host.api, phone = host.app !== 'pc', sp = () => (host.sport() === 'golf' ? 'golf' : 'tt');
    const say = (e) => { const el = panel.querySelector('.cb-err'); el.textContent = e ? e.message || String(e) : ''; el.hidden = !e; };
    const run = (p) => Promise.resolve(p).then((r) => { say(null); return r; }).catch(say);

    /* ---------- 그리기 ---------- */
    function table(d) {
      const g = d.go && host.goName(d.go);
      return `<div class="cb-found"><b>${E(d.title)}</b><div class="cb-ft">${E(d.text)}</div>${(d.rows || []).length ? `<div class="cb-tbl" tabindex="0" role="region" aria-label="${E(d.title)} 표"><table><thead><tr>${d.cols.map((c) => `<th>${E(c)}</th>`).join('')}</tr></thead><tbody>${d.rows.map((r) => `<tr>${r.map((c) => `<td>${E(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`
        + (d.more ? `<div class="cb-mut">이 밖에 ${Number(d.more).toLocaleString()}줄이 더 있습니다.</div>` : '') + (g ? `<button type="button" class="cb-link" data-cb="go" data-go="${E(d.go)}">${E(g)} 열기 ${ic('go')}</button>` : '') + '</div>';
    }
    const docGo = (d) => (d.url && /^https:/.test(d.url) ? `<a class="cb-link" href="${E(d.url)}" target="_blank" rel="noopener">원문 열기 ${ic('go')}</a>` : d.go && host.goName(d.go) ? `<button type="button" class="cb-link" data-cb="go" data-go="${E(d.go)}">${E(host.goName(d.go))} ${ic('go')}</button>` : '');
    function answer(t, e) {
      const a = t.answers[e]; if (!a) return '';
      const w = a.status === 'working', see = !!t.base.scene, wait = `<p class="cb-why"><span class="cb-dots"><i></i><i></i><i></i></span>${e === 'local' ? see ? '내 PC에서 장면 2장을 보는 중입니다. 몇 분 걸릴 수 있습니다.' : '내 PC에서 계산하는 중입니다. 1~2분 걸릴 수 있습니다.' : see ? '장면을 보고 있습니다.' : '답을 쓰고 있습니다.'}</p>`;
      return `<div class="cb-a ${a.status}"><div class="cb-ah"><b>${NAME[e]}</b><span class="cb-mut">${E(a.model || '')}${a.status === 'done' && a.ms ? ` · ${(a.ms / 1000).toFixed(1)}초` : ''}</span>${w || (phone && !t.relay) ? '' : `<button type="button" class="cb-mini cb-ico" data-cb="retry" data-t="${t.id}" data-e="${e}" aria-label="${NAME[e]} 다시 답변" title="다시 답변">${ic('redo')}</button>`}</div>${w ? (a.text ? md(a.text) : '') + wait : a.status === 'done' ? md(a.text) : `<p class="cb-why">${E(a.error)}</p>`}</div>`;
    }
    function turn(t) {
      const b = t.base, A = t.answers, got = ['claude', 'local'].filter((e) => A[e] && A[e].status === 'done');
      const docs = [...(b.docs || [])], first = !b.scene && !got.length && !(b.data || []).length && !(b.notes || []).length ? docs.shift() : null, both = A.claude && A.local;
      const src = docs.map((d) => [`${d.kind || '자료'} · ${d.title}`, d.text, docGo(d)]);
      const none = !(b.data || []).length && !(b.docs || []).length && !(b.notes || []).length;
      const sc = b.scene, none0 = none && !sc, thumbs = sc ? (sc.items || []).filter((x) => x.thumb) : [];
      return `<div class="cb-turn" data-turn="${t.id}"><div class="cb-q">${E(t.question)}</div>`
        + (sc ? `<div class="cb-shots">${thumbs.map((x, i) => `<figure><img src="${E(x.thumb)}" alt="${E(x.label)}"><figcaption>${i + 1}. ${E(x.label)}</figcaption></figure>`).join('')}</div><div class="cb-shotinfo"><span class="cb-mut">${E(sc.title || '')}${sc.only ? ' · 내 PC AI에게만 보냄' : ''}</span>${thumbs.length ? `<button type="button" class="cb-mini" data-cb="moreshot" data-t="${t.id}">${ic('pic')}이 장면으로 더 묻기</button>` : ''}</div>${sc.facts ? `<details class="cb-src"><summary>함께 보낸 측정값</summary><div class="cb-ft">${E(sc.facts)}</div></details>` : ''}` : '')
        + (b.notes || []).map((n) => `<div class="cb-found mine"><b>내가 직접 쓴 답</b><div class="cb-ft">${E(n.answer)}</div></div>`).join('') + (b.data || []).map(table).join('')
        + (first ? `<div class="cb-found"><b>바로 찾은 ${E(first.kind || '자료')}</b><div class="cb-sub">${E(first.title)}</div><div class="cb-ft${first.text.length > 230 ? ' clip' : ''}">${E(first.text)}</div>${first.text.length > 230 ? '<button type="button" class="cb-mini" data-cb="unclip">더 보기</button> ' : ''}${docGo(first)}</div>` : '')
        + (none0 ? `<div class="cb-found"><div class="cb-ft">가지고 있는 자료에서는 찾지 못했습니다. 화면 이름, 기술 이름, 선수 이름을 넣어 다시 물어봐 주세요.</div></div>` : '')
        + (t.wait ? `<p class="cb-why">${t.wait.busy ? '<span class="cb-dots"><i></i><i></i><i></i></span>' : ''}${E(t.wait.text)}${t.wait.need === 'drive' && host.connect ? ' <button type="button" class="cb-mini" data-cb="connect">드라이브 연결</button>' : ''}${t.wait.again ? ` <button type="button" class="cb-mini" data-cb="again" data-t="${t.id}">다시 묻기</button>` : ''}</p>` : '')
        + (A.claude || A.local ? `<div class="cb-two${both ? '' : ' one'}">${answer(t, 'claude')}${answer(t, 'local')}</div>` : '')
        + (got.length === 2 && !phone ? `<div class="cb-pick" role="group" aria-label="어느 답이 나았나요?"><span>어느 답이 나았나요?</span>${Object.entries(st.picks).map(([k, n]) => `<button type="button" class="cb-mini${t.pick === k ? ' on' : ''}" data-cb="rate" data-t="${t.id}" data-k="${k}" aria-pressed="${t.pick === k}">${E(n)}</button>`).join('')}</div>` : '')
        + (noteFor === t.id ? `<form class="cb-note" data-cbf="note"><b>올바른 답 직접 적기</b><span class="cb-mut">${phone ? '이 휴대폰에서 비슷한 질문을 하면 이 답을 가장 먼저 보여 줍니다.' : '다음에 비슷한 질문이 오면 두 AI가 이 답을 가장 먼저 봅니다. AI 답을 붙여넣지 말고 아는 내용을 적어 주세요.'}</span><input name="q" maxlength="500" value="${E(t.question)}" aria-label="질문"><textarea name="a" rows="3" maxlength="4000" aria-label="올바른 답" required></textarea><div><button class="cb-main">저장</button> <button type="button" class="cb-mini" data-cb="nonote">취소</button></div></form>` : '')
        + `<div class="cb-foot">${src.length ? `<details class="cb-src"><summary>참고한 자료 ${src.length}개</summary>${src.map(([h, x, g]) => `<details><summary>${E(h)}</summary><div class="cb-ft">${E(x)}</div>${g}</details>`).join('')}</details>` : ''}${noteFor === t.id ? '' : `<button type="button" class="cb-mini" data-cb="note" data-t="${t.id}">${ic('pen')}올바른 답 직접 적기</button>`}</div></div>`;
    }
    const notesHtml = () => `<div class="cb-set"><b>내가 직접 쓴 답 ${st.notes.length}개</b>${st.notes.map((n) => `<div class="cb-n"><span><b>${E(n.question)}</b><br>${E(n.answer)}</span><button type="button" class="cb-mini" data-cb="hide" data-n="${n.id}">빼기</button></div>`).join('') || '<span class="cb-mut">답 아래 [올바른 답 직접 적기]로 더합니다.</span>'}</div>`;
    const clearHtml = () => `<div class="cb-set"><button type="button" class="cb-mini" data-cb="clear">${ic('trash')}${sureClear > Date.now() ? '한 번 더 누르면 지웁니다' : '이 대화 지우기'}</button></div>`;
    function moreHtml() {
      if (phone) return `<div class="cb-set"><b>연결 상태</b><span>${E(st.link.why)}</span>${st.link.need === 'drive' && host.connect ? '<span><button type="button" class="cb-mini" data-cb="connect">드라이브 연결</button></span>' : ''}</div>
        <label class="cb-set row"><input type="checkbox" data-cbs="ai"${st.config.ai ? ' checked' : ''}><span>내 PC의 두 AI에게도 묻기<small>질문과 찾은 기록이 내 구글 드라이브를 거쳐 내 PC로 갑니다. 끄면 이 휴대폰 안에서만 찾습니다.</small></span></label>${notesHtml()}${clearHtml()}`;
      const L = st.local, C = st.claude, k = Object.values(st.score.kinds), Q = st.picks, c = st.config;
      return `<div class="cb-set"><b>연결 상태</b><span><i class="cb-led${C.ok ? ' on' : ''}"></i>Claude 구독: ${E(C.why)} · 오늘 ${C.used}번 물음</span><span><i class="cb-led${L.ok ? ' on' : ''}"></i>내 PC AI: ${E(L.why)}${L.free != null ? ` · 빈 메모리 ${L.free.toFixed(1)}GB` : ''}${st.waiting ? ` · 밀린 질문 ${st.waiting}개` : ''}</span><span id="cbPhone" class="cb-mut">휴대폰 앱 연결을 확인하고 있습니다.</span></div>
        <div class="cb-set"><b>비교 표</b><span class="cb-mut">내 PC AI 모델 ${E(st.score.model)} 기준. 20번 넘게 평가한 뒤 비율을 보고 [답변 방식]을 고르세요. 저절로 바뀌지는 않습니다.</span><div class="cb-tbl"><table><thead><tr><th>질문 종류</th>${Object.values(Q).map((n) => `<th>${E(n)}</th>`).join('')}<th>내 PC AI가 같거나 나음</th></tr></thead><tbody>${k.map((r) => `<tr><td>${E(r.name)}</td>${Object.keys(Q).map((p) => `<td>${r[p]}</td>`).join('')}<td><b>${r.even == null ? '-' : r.even + '%'}</b></td></tr>`).join('')}</tbody></table></div></div>
        <label class="cb-set row"><input type="checkbox" data-cbs="records"${c.records ? ' checked' : ''}><span>내 기록도 Claude에게 보여 주기<small>사람 이름은 ‘선수1’처럼 바꿔 보냅니다. 끄면 사용법과 이론만 묻고, 기록 표는 화면에만 나옵니다.</small></span></label>
        <label class="cb-set row"><input type="checkbox" data-cbs="local_later"${c.local_later ? ' checked' : ''}><span>메모리가 비면 내 PC AI가 밀린 질문에 답하기<small>PC가 켜져 있을 때 5분마다 확인합니다.</small></span></label>
        <div class="cb-set row2"><label>내 PC AI 모델 <select data-cbs="local_model">${[...new Set([c.local_model, ...L.models])].map((m) => `<option${m === c.local_model ? ' selected' : ''}>${E(m)}</option>`).join('')}</select></label><label>Claude 하루 최대 <input type="number" min="0" max="1000" value="${c.claude_daily}" data-cbs="claude_daily"> 번</label><span class="cb-mut">구독 한도를 다른 프로그램과 나눠 쓰므로 정해 둔 횟수입니다. 0이면 Claude를 쓰지 않습니다.</span></div>${notesHtml()}${clearHtml()}`;
    }
    function draw(bottom) {
      if (!panel || !st) return;
      const log = panel.querySelector('.cb-log'), keep = log.scrollTop, near = bottom || log.scrollHeight - log.scrollTop - log.clientHeight < 90;
      const draft = panel.querySelector('.cb-note textarea'), text = draft && draft.value, foc = draft && document.activeElement === draft;
      const pr = panel.querySelector('[data-cbs="priority"]'); if (pr) pr.innerHTML = Object.entries(st.priorities).map(([k, n]) => `<option value="${k}"${k === st.config.priority ? ' selected' : ''}>${E(n)}</option>`).join('');
      const m = panel.querySelector('.cb-more'); m.hidden = !more; log.hidden = more; panel.querySelector('.cb-in').hidden = more; drawTray(); const sb = panel.querySelector('[data-cb="more"]'); sb.setAttribute('aria-expanded', more); sb.classList.toggle('on', more); if (more) m.innerHTML = moreHtml();
      const key = (s) => s.closest('.cb-turn').dataset.turn + s.textContent, opened = [...log.querySelectorAll('details[open]>summary')].map(key), un = [...log.querySelectorAll('.cb-ft.open')].map((s) => s.closest('.cb-turn').dataset.turn);
      log.innerHTML = turns.length ? turns.map(turn).join('') : `<div class="cb-hi">${face(sp())}<h2>무엇이든 물어보세요</h2><p>${E(host.hello)}</p><div class="cb-ex">${host.ex(sp()).map((x) => `<button type="button" data-cb="ex">${E(x)}</button>`).join('')}</div></div>`;
      log.querySelectorAll('summary').forEach((s) => { if (opened.includes(key(s))) s.parentElement.open = true; });
      un.forEach((id) => { const x = log.querySelector(`[data-turn="${id}"] .cb-ft.clip`); if (x) unclip(x); });
      const d2 = panel.querySelector('.cb-note textarea'); if (d2 && text) d2.value = text; if (d2 && foc) d2.focus();
      if (near && bottom && turns.length) { const last = log.lastElementChild; log.scrollTop = Math.min(log.scrollHeight, last.offsetTop - 12); } else log.scrollTop = near && !phone ? log.scrollHeight : keep;
      mood();
    }
    function unclip(x) { x.classList.remove('clip'); x.classList.add('open'); const b = x.parentElement.querySelector('[data-cb="unclip"]'); if (b) b.remove(); }

    /* ---------- 장면함: 고르기 → 얼굴 가리기 → 보낼 때마다 확인 ---------- */
    const SC = () => window.CBSCENE, left = () => (tray ? tray.shots.filter((x) => !x.heads && !x.spots.length).length : 0);
    function drawTray() {
      const el = panel.querySelector('.cb-tray'); el.hidden = more || !tray; if (el.hidden) { el.innerHTML = ''; return; }
      if (sure) return drawSure(el);
      const c = busyPic ? {} : SC().can(), n = tray.shots.length, bt = (k, s) => `<button type="button" class="cb-mini" data-cb="${k}"${busyPic ? ' disabled' : ''}>${E(s)}</button>`;
      el.innerHTML = `<div class="cb-trh"><b>${n ? E(tray.title) : '어떤 장면을 보여 줄까요?'}</b><button type="button" class="cb-mini cb-ico" data-cb="notray" aria-label="장면 빼기" title="장면 빼기">${ic('x')}</button></div>`
        + (busyPic ? '<p class="cb-why"><span class="cb-dots"><i></i><i></i><i></i></span>영상에서 장면을 꺼내고 있습니다.</p>' : '')
        + (n ? `<div class="cb-pics">${tray.shots.map((x, i) => `<div class="cb-pic${!x.heads && !x.spots.length ? ' warn' : ''}"><button type="button" data-cb="big" data-i="${i}" aria-label="${i + 1}번 장면 크게 보기: ${E(x.label)}"></button><button type="button" class="cb-px" data-cb="cutpic" data-i="${i}" aria-label="${i + 1}번 장면 빼기">${ic('x')}</button><span>${i + 1}. ${E(x.label)}</span></div>`).join('')}</div>
          ${tray.shots.some((x) => x.sent) ? '' : `<label class="cb-blur"><input type="checkbox" data-cbt="blur"${blur ? ' checked' : ''}><span>얼굴 가리기<span class="cb-mut"> · 장면을 누르면 크게 보고 더 가릴 수 있습니다</span></span></label>`}
          ${left() ? `<p class="cb-warn">얼굴을 다 찾지 못한 장면이 ${left()}장 있습니다. 얼굴이 보이면 노란 테두리 장면을 눌러 직접 가려 주세요.</p>` : ''}
          ${(tray.ex || []).length ? `<div class="cb-try">${tray.ex.map((x) => `<button type="button" class="cb-mini" data-cb="tryq">${E(x)}</button>`).join('')}</div>` : ''}` : '')
        + `<div class="cb-from">${c.auto && !(n && tray.from === c.auto) ? bt('auto', `${c.auto}의 주요 장면`) : ''}${c.now ? bt('now', '지금 화면') : ''}${bt('photo', '사진 고르기')}</div>`
        + (!n && !c.now && !busyPic ? `<p class="cb-mut">${phone ? '분석 결과 화면에서 비서를 열면 영상 장면을 바로 고를 수 있습니다.' : '경기 분석 보기, 레슨, 골프 스윙 화면에서는 영상 장면을 바로 고를 수 있습니다. 화면 캡처를 Ctrl+V로 붙여 넣어도 됩니다.'}</p>` : '');
      el.querySelectorAll('.cb-pic > button:first-child').forEach((b, i) => b.append(SC().bake(tray.shots[i], blur, 260)));
    }
    function drawSure(el) {        // 보낼 때마다 확인
      const n = tray.shots.length, bad = left(), C = st.claude, noDrive = phone && (st.link.need === 'drive' || !st.config.ai), rec = phone || st.config.records;
      const who = tray.shots.some((x) => x.sent) ? '전에 보낸 장면을 그대로 씁니다.' : !blur && tray.shots.some((x) => (x.heads || x.some || []).length) ? '얼굴을 가리지 않았습니다.' : bad ? `얼굴을 다 가리지 못한 장면이 ${bad}장 있습니다.` : phone ? '선수 얼굴은 가렸고, 다른 사람 얼굴은 PC가 보내기 전에 찾아 가립니다.' : '찾은 얼굴은 모두 가렸습니다. 작은 관중 얼굴은 남아 있을 수 있습니다.';
      el.innerHTML = noDrive ? `<div class="cb-sure" tabindex="-1" role="group" aria-label="보내기 전 확인"><b>장면을 보려면 내 PC의 AI가 필요합니다</b><p>${st.config.ai ? '드라이브를 연결하면 장면이 내 구글 드라이브를 거쳐 내 PC로 갑니다.' : '설정에서 [내 PC의 두 AI에게도 묻기]를 켜 주세요.'}</p><div>${st.config.ai && host.connect ? '<button type="button" class="cb-main" data-cb="connect">드라이브 연결</button>' : ''}<button type="button" class="cb-mini" data-cb="nosure">돌아가기</button></div></div>`
        : `<div class="cb-sure" tabindex="-1" role="group" aria-label="보내기 전 확인"><b>장면 ${n}장을 Claude에게 보낼까요?</b><p>“${E(sure)}”</p><p>${phone ? '장면이 내 구글 드라이브를 거쳐 내 PC로 가고, PC가 Claude에게 보냅니다. ' : '장면이 인터넷으로 Claude에게 갑니다. '}${tray.facts ? (rec ? '측정값도 함께 가고, 선수 이름은 ‘선수1’처럼 바꿉니다. ' : '설정에 따라 측정값은 빼고 보냅니다. ') : ''}${who}</p>${!phone && !C.ok ? `<p class="cb-warn">지금은 Claude가 답할 수 없습니다. ${E(C.why)}</p>` : ''}
          <div><button type="button" class="cb-main" data-cb="yes">보내기</button><button type="button" class="cb-mini" data-cb="only">내 PC AI에게만</button><button type="button" class="cb-mini" data-cb="nosure">취소</button></div><p class="cb-mut">‘내 PC AI에게만’은 Claude에 보내지 않습니다${phone ? '. 드라이브는 거칩니다' : ''}. 두 장만 보고, 더 느리고 덜 정확합니다.</p></div>`;
    }
    async function pick(f, add) {
      if (busyPic) return; const keepS = tray ? tray.shots : []; tray = tray || { shots: [], title: '' }; busyPic = true; sure = ''; (window.__busy ||= new Set()).add('chat-scene'); drawTray();
      try {
        const s = await f(); if (!panel || !tray) return;
        if (add && keepS.length) { const room = SC().MAX - keepS.length; if (room <= 0) throw new Error(`장면은 한 번에 ${SC().MAX}장까지 보낼 수 있습니다. 먼저 하나를 빼 주세요.`); tray.shots = keepS.concat(s.shots.slice(0, room)); if (!tray.facts && s.facts) Object.assign(tray, { facts: s.facts, names: s.names, hint: s.hint, title: s.title }); } else tray = s;
        say(null);
      } catch (e) { say(e); } finally { busyPic = false; window.__busy.delete('chat-scene'); if (panel) { drawTray(); ph(); } }
    }
    const fromView = () => { const t = SC().can().auto; return pick(async () => Object.assign(await SC().auto(), { from: t })); };
    const ph = () => { panel.querySelector('.cb-in textarea').placeholder = tray && tray.shots.length ? '장면에 대해 물어보세요' : '궁금한 것을 적어 주세요'; };
    function dropTray() { tray = null; sure = ''; big = -1; zoom(); drawTray(); ph(); }
    function zoom() {              // 크게 보며 손으로 가리기
      const z = panel.querySelector('.cb-zoom'), s = tray && tray.shots[big]; z.hidden = !s; if (!s) { z.innerHTML = ''; return; }
      z.innerHTML = `<div class="cb-zh"><b>${big + 1}. ${E(s.label)}</b><button type="button" class="cb-main" data-cb="zdone">다 됐습니다</button></div><div class="cb-zc"></div><div class="cb-zf"><span>${s.sent ? '전에 보낸 장면입니다.' : '가리고 싶은 자리를 누르면 모자이크가 됩니다.'}</span>${s.spots.length ? '<button type="button" class="cb-mini" data-cb="zundo">마지막 것 되돌리기</button>' : ''}</div>`;
      const c = SC().bake(s, blur); z.querySelector('.cb-zc').append(c);
      if (!s.sent) c.addEventListener('click', (e) => { const b = c.getBoundingClientRect(), k = s.c.width / b.width; s.spots.push({ x: (e.clientX - b.left) * k, y: (e.clientY - b.top) * k, r: Math.max(s.c.width, s.c.height) * 0.035 }); zoom(); });
    }
    async function scene() {       // 화면의 [이 장면 묻기] 단추
      await open(); if (!SC()) return say(new Error('장면 기능을 불러오지 못했습니다. 화면을 새로 고쳐 주세요.')); more = false; dropTray(); draw();
      const c = SC().can(); if (c.auto) await fromView(); else if (c.now) await pick(SC().frame); else { tray = { shots: [], title: '' }; drawTray(); }
    }
    async function reuse(t, text) { // 보냈던 장면으로 이어 묻기(다시 확인을 받는다)
      const d = await api.scene(t.id); await pick(() => SC().unpack(d)); const box = panel.querySelector('.cb-in textarea'); if (text) { box.value = text; fit(box); } box.focus();
    }
    async function sendScene(only) {
      const text = sure; if (!text || !tray) return; sure = ''; busyPic = true; drawTray();
      try {
        const t = await api.ask(text, SC().pack(tray, blur, only)); busyPic = false;
        if (!t.base.scene) throw new Error('프로그램이 이전 버전으로 켜져 있어 장면을 보지 못합니다. 검은 창을 닫고 run_studio.bat을 다시 실행해 주세요.');
        put(t); const box = panel.querySelector('.cb-in textarea'); box.value = ''; fit(box); dropTray(); say(null); draw(true); poll();
      } catch (e) { say(e); } finally { busyPic = false; drawTray(); }
    }

    /* ---------- 동작 ---------- */
    const put = (t) => { const i = turns.findIndex((x) => x.id === t.id); if (i < 0) turns.push(t); else turns[i] = t; };
    const waiting = () => turns.filter((t) => (t.wait && t.wait.busy) || Object.values(t.answers).some((a) => a.status === 'working'));
    async function poll() {
      if (polling) return; polling = true; let bad = 0; mood();
      try {
        while (waiting().length) {
          await new Promise((r) => setTimeout(r, phone ? 500 : 1000));
          for (const t of waiting()) {
            try { const n = await api.turn(t.id); bad = 0; if (JSON.stringify(n) !== JSON.stringify(t)) { put(n); draw(); if (!waiting().length && Object.values(n.answers).some((a) => a.status === 'done')) tell(panel.hidden ? '답이 준비됐어요. 눌러서 확인하세요' : '', 0); } } catch (e) { if (++bad > 5) throw e; }
          }
        }
      } catch (e) { say(e); } finally { polling = false; mood(); }
    }
    async function send(text) {
      const box = panel.querySelector('.cb-in textarea'), b = panel.querySelector('.cb-in .cb-main');
      text = (text || box.value).trim(); if (!text || b.disabled) return;
      if (tray && tray.shots.length) { if (busyPic) return; if (st) { sure = text.slice(0, 1000); drawTray(); panel.querySelector('.cb-sure').focus(); } return; }
      if (tray) dropTray();
      b.disabled = true;
      try { if (more) more = false; put(await api.ask(text)); box.value = ''; fit(box); say(null); draw(true); poll(); } catch (e) { say(e); } finally { b.disabled = false; if (!phone) box.focus(); }
    }
    const fit = (b) => { b.style.height = 'auto'; b.style.height = Math.min(140, b.scrollHeight + 2) + 'px'; };
    const refresh = async (all) => { st = await api.state(); if (all) turns = st.turns; };
    async function phones() {       // PC 설정: 휴대폰 앱 연결 상태
      if (phone || !more) return;
      let h; try { h = (await api.phone()).items.map((x) => {
        const s = { on: '연결됨. 휴대폰에서 묻는 질문에 이 PC가 답합니다.', noconn: '드라이브 연결 전입니다.', off: '유튜브·질문 받기가 꺼져 있습니다.', badkey: '연결 암호가 다릅니다.', old: '드라이브 스크립트가 예전 것입니다. 아래 단추로 복사해 Apps Script에 바꿔 붙이고 새 버전으로 배포해 주세요.', net: '드라이브에 연결하지 못했습니다.' }[x.state] || '확인하는 중입니다.';
        return `<span><i class="cb-led${x.state === 'on' ? ' on' : ''}"></i>휴대폰 ${E(x.app)}: ${s}${x.script ? ` <button type="button" class="cb-mini" data-cb="copy" data-s="${E(x.script)}">스크립트 복사</button>` : ''}${host.goName(x.go) && x.state !== 'on' ? ` <button type="button" class="cb-link" data-cb="go" data-go="${x.go}">${E(host.goName(x.go))} ${ic('go')}</button>` : ''}</span>`;
      }).join(''); } catch (e) { h = E(e.message); }
      const el = panel.querySelector('#cbPhone'); if (el) { el.className = 'cb-ph'; el.innerHTML = h; }
    }

    function build() {
      panel = document.createElement('div'); panel.id = 'cbPanel'; panel.className = 'cbx ' + (phone ? 'phone' : 'pc'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'AI 비서');
      panel.innerHTML = `<div class="cb-top"><span class="cb-av">${face(sp())}</span><b class="cb-ttl">AI 비서</b><span class="cb-sp"></span>${phone ? '' : '<label class="cb-pr">답변 방식 <select data-cbs="priority" aria-label="답변 방식"></select></label>'}
        <button type="button" class="cb-mini cb-ico" data-cb="more" title="설정" aria-label="설정" aria-expanded="false">${ic('set')}</button><button type="button" class="cb-mini cb-ico" data-cb="close" title="닫기" aria-label="닫기">${ic('x')}</button></div>
        <div class="cb-more" hidden></div><div class="cb-log" aria-live="polite"></div><div class="cb-err" role="alert" hidden></div>
        <div class="cb-tray" hidden></div><div class="cb-zoom" hidden></div><input type="file" class="cb-file" accept="image/*" multiple hidden>
        <form class="cb-in" data-cbf="ask"><button type="button" class="cb-mini cb-ico" data-cb="tray" title="장면 보여 주기" aria-label="장면 보여 주기">${ic('pic')}</button><textarea rows="1" maxlength="1000" placeholder="궁금한 것을 적어 주세요" aria-label="질문" enterkeyhint="send"></textarea><button class="cb-main cb-ico" aria-label="물어보기" title="물어보기 (Enter)">${ic('send')}</button></form>`;
      host.root.appendChild(panel);
      panel.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cb]'); if (!b) return;
        const k = b.dataset.cb, t = turns.find((x) => String(x.id) === b.dataset.t), id = t && t.id;
        if (k === 'close') return close();
        if (k === 'ex') return send(b.textContent);
        if (k === 'unclip') return unclip(b.parentElement.querySelector('.cb-ft'));
        if (k === 'more') { more = !more; draw(); if (more) run(refresh().then(() => { draw(); return phones(); })); return; }
        if (k === 'go') { host.go(b.dataset.go); if (phone || innerWidth < 1000) close(); return; }
        if (k === 'connect') { close(); return host.connect(); }
        if (k === 'copy') return run(navigator.clipboard.writeText(b.dataset.s).then(() => { b.textContent = '복사했습니다'; }));
        if (k === 'note') { noteFor = id; draw(); panel.querySelector('.cb-note textarea').focus(); return; }
        if (k === 'nonote') { noteFor = null; return draw(); }
        if (k === 'again') return t.base.scene ? run(reuse(t, t.question)) : send(t.question);
        if (k === 'moreshot') return run(reuse(t));
        if (k === 'tray') { if (!SC()) return say(new Error('장면 기능을 불러오지 못했습니다. 화면을 새로 고쳐 주세요.')); if (tray) return dropTray(); const c = SC().can(); if (c.auto) return fromView(); tray = { shots: [], title: '' }; return drawTray(); }
        if (k === 'notray') return dropTray();
        if (k === 'auto') return fromView();
        if (k === 'now') return pick(SC().frame, true);
        if (k === 'photo') return panel.querySelector('.cb-file').click();
        if (k === 'big') { big = Number(b.dataset.i); return zoom(); }
        if (k === 'zdone') { big = -1; zoom(); return drawTray(); }
        if (k === 'zundo') { tray.shots[big].spots.pop(); return zoom(); }
        if (k === 'cutpic') { tray.shots.splice(Number(b.dataset.i), 1); if (!tray.shots.length) return dropTray(); return drawTray(); }
        if (k === 'tryq') { const x = panel.querySelector('.cb-in textarea'); x.value = b.textContent; fit(x); return send(); }
        if (k === 'nosure') { sure = ''; drawTray(); if (!phone) panel.querySelector('.cb-in textarea').focus(); return; }
        if (k === 'yes' || k === 'only') return sendScene(k === 'only');
        if (k === 'retry') return run(Promise.resolve(api.retry(id, b.dataset.e)).then((n) => { put(n); draw(); poll(); }));
        if (k === 'rate') return run(Promise.resolve(api.rate(id, b.dataset.k)).then((d) => { put(d.turn); st.score = d.score; draw(); }));
        if (k === 'hide') return run(Promise.resolve(api.noteOff(Number(b.dataset.n))).then((d) => { st.notes = d.notes; draw(); phones(); }));
        if (k === 'clear') { if (sureClear < Date.now()) { sureClear = Date.now() + 4000; b.lastChild.textContent = '한 번 더 누르면 지웁니다'; setTimeout(() => { if (more) { draw(); phones(); } }, 4100); return; } sureClear = 0; dropTray(); return run(Promise.resolve(api.clear()).then((d) => { st = d; turns = []; more = false; draw(); })); }
      });
      panel.querySelector('.cb-file').addEventListener('change', (e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) pick(() => SC().photos(f), true); });
      panel.addEventListener('paste', (e) => { const f = [...((e.clipboardData && e.clipboardData.files) || [])].filter((x) => /^image\//.test(x.type)); if (f.length && SC()) { e.preventDefault(); pick(() => SC().photos(f), true); } });
      panel.addEventListener('change', (e) => { if (e.target.dataset.cbt === 'blur') { blur = e.target.checked; return drawTray(); } const k = e.target.dataset.cbs; if (k) run(Promise.resolve(api.set(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value)).then((d) => { st = d; draw(); return phones(); })).then(() => { if (st) draw(); phones(); }); });
      panel.addEventListener('input', (e) => { if (e.target.closest('.cb-in')) fit(e.target); });
      panel.addEventListener('submit', (e) => {
        e.preventDefault(); const f = e.target; if (f.dataset.cbf === 'ask') return send();
        run(Promise.resolve(api.note(f.q.value, f.a.value)).then((d) => { st.notes = d.notes; noteFor = null; draw(); host.toast('저장했습니다. 비슷한 질문이 오면 이 답을 먼저 봅니다.'); }));
      });
      panel.addEventListener('keydown', (e) => {      // 재생 단축키(스페이스·화살표)가 먹지 않게 여기서 멈춘다
        if (!(e.ctrlKey || e.metaKey) && e.key !== 'F1') e.stopPropagation();
        if (e.key === 'Escape') { if (big >= 0) { big = -1; zoom(); drawTray(); } else if (sure) { sure = ''; drawTray(); } else if (more) { more = false; draw(); } else close(); }
        else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.closest('.cb-in')) { e.preventDefault(); send(); }
      });
      if (phone && window.visualViewport) { const v = visualViewport, f = () => { if (panel.hidden) return; const kb = innerHeight - v.height > 120 && !host.turned?.(); panel.style.height = kb ? v.height + 'px' : ''; panel.style.top = kb ? v.offsetTop + 'px' : ''; panel.classList.toggle('kb', kb); }; v.addEventListener('resize', f); v.addEventListener('scroll', f); }
    }
    let back = null;
    async function open() {
      if (!panel) build();
      const was = panel.hidden || !st; back = was ? document.activeElement : back; panel.hidden = false; pet.classList.add('open'); tell(''); place();
      panel.querySelector('.cb-av').innerHTML = face(sp()); if (!phone) panel.querySelector('.cb-in textarea').focus();
      try { await refresh(true); say(null); draw(was && turns.length > 0); poll(); } catch (e) { say(e); }
    }
    function close() { sure = ''; big = -1; zoom(); panel.hidden = true; more = false; pet.classList.remove('open'); place(); if (back && back.isConnected && back !== document.body) back.focus(); else go.focus({ preventScroll: true }); }

    /* ---------- 화면 구석의 비서 ---------- */
    let conf = {}; try { conf = JSON.parse(localStorage.getItem('cb.pet')) || {}; } catch (e) { /* 처음 */ }
    const keepConf = () => { try { localStorage.setItem('cb.pet', JSON.stringify(conf)); } catch (e) { /* 저장이 막힌 브라우저 */ } };
    const pet = document.createElement('div'); pet.id = 'cbPet'; pet.className = 'cbx ' + (phone ? 'phone ' + host.app : 'pc'); pet.hidden = conf.off === true;
    pet.innerHTML = `<div class="cb-say" role="status" hidden></div><button type="button" class="cb-go" aria-label="AI 비서에게 묻기" title="AI 비서에게 묻기${phone ? '' : '. 끌어서 옮길 수 있습니다'}"></button>${phone ? '' : `<button type="button" class="cb-hide" aria-label="비서 숨기기" title="숨기기. 위쪽 [비서] 단추로 다시 부릅니다">${ic('x')}</button>`}`;
    host.root.appendChild(pet);
    const go = pet.querySelector('.cb-go'), talk = pet.querySelector('.cb-say'); let shown = '', tm = 0;
    function mood() { const s = sp(); if (s !== shown) { shown = s; go.innerHTML = face(s); if (panel) panel.querySelector('.cb-av').innerHTML = face(s); if (panel && st && !turns.length && !more) draw(); } const w = waiting().length > 0; pet.classList.toggle('think', w); if (panel) panel.classList.toggle('think', w); }
    function tell(s, ms) { talk.textContent = s || ''; talk.hidden = !s; clearTimeout(tm); if (s && ms) tm = setTimeout(() => tell(''), ms); }
    function show(on) { if (!phone) { conf.off = !on; keepConf(); } pet.hidden = !on; }
    function place() {            // PC: 비서 자리(오른쪽·아래에서 잰 거리)와 그 옆 대화 창
      if (phone) return;
      const vw = innerWidth, vh = innerHeight, w = 76, h = 76, r = Math.max(8, Math.min(vw - w - 8, conf.r ?? 18)), b = Math.max(8, Math.min(vh - h - 8, conf.b ?? 16)), right = r > vw / 2;
      pet.style.right = r + 'px'; pet.style.bottom = b + 'px'; pet.classList.toggle('left', right);
      if (!panel || panel.hidden) return;
      const S = panel.style, W = Math.min(vw - 24, vw >= 1500 ? 780 : 640); S.width = W + 'px';
      if (right) { S.left = Math.max(12, Math.min(vw - W - 12, vw - r - w)) + 'px'; S.right = 'auto'; } else { S.right = Math.max(12, Math.min(vw - W - 12, r)) + 'px'; S.left = 'auto'; }
      const above = vh - b - h - 20, tall = Math.min(820, vh - 24);
      if (above >= Math.min(560, vh * .62)) { S.bottom = b + h + 8 + 'px'; S.height = Math.min(tall, above) + 'px'; } else { S.bottom = '12px'; S.height = tall + 'px'; S[right ? 'left' : 'right'] = Math.min(vw - W - 12, (right ? vw - r : r + w) + 10) + 'px'; }
    }
    let grab = null, moved = false;
    if (!phone) {
      go.addEventListener('pointerdown', (e) => { moved = false; if (e.button) return; grab = { x: e.clientX, y: e.clientY, r: parseFloat(pet.style.right) || 0, b: parseFloat(pet.style.bottom) || 0, on: false }; go.setPointerCapture(e.pointerId); });
      go.addEventListener('pointermove', (e) => { if (!grab) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y; if (!grab.on && Math.hypot(dx, dy) < 6) return; grab.on = true; conf.r = grab.r - dx; conf.b = grab.b - dy; place(); });
      const drop = () => { if (grab && grab.on) { conf.r = parseFloat(pet.style.right); conf.b = parseFloat(pet.style.bottom); keepConf(); moved = true; } grab = null; };
      go.addEventListener('pointerup', drop); go.addEventListener('pointercancel', drop);
      pet.querySelector('.cb-hide').addEventListener('click', () => { show(false); host.toast('비서를 숨겼습니다. 위쪽 [비서] 단추를 누르면 다시 나옵니다.'); });
      addEventListener('resize', place);
    }
    go.addEventListener('click', () => { if (moved) { moved = false; return; } if (panel && !panel.hidden) close(); else open(); });
    talk.addEventListener('click', () => open());
    place(); mood();
    if (!window.CBSCENE && HERE) { const j = document.createElement('script'); j.src = HERE.replace(/chat\.js(\?.*)?$/, 'scene.js$1'); document.head.append(j); }
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-askscene]')) scene(); });
    return { scene, open, close, mood, show, pet, ask: (t) => open().then(() => send(t)), isOpen: () => !!panel && !panel.hidden, tell };
  }

  window.CHAT = { mount, face, icon: ic };

  /* ================================================================ PC 프로그램 */
  if (!document.body.classList.contains('sh') || typeof S === 'undefined' || typeof go !== 'function') return;
  let session; try { session = sessionStorage.getItem('cb.session'); if (!session) { session = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); sessionStorage.setItem('cb.session', session); } } catch (e) { session = 'x' + Date.now(); }
  async function call(body) {
    let r; try { r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ session }, body)) }); } catch (e) { throw new Error('프로그램에 연결하지 못했습니다. 검은 창이 켜져 있는지 확인해 주세요.'); }
    const d = await r.json().catch(() => ({}));
    if (r.status === 404) throw new Error('프로그램이 이전 버전으로 켜져 있습니다. 검은 창을 닫고 run_studio.bat을 다시 실행해 주세요.');
    if (!r.ok || d.error) throw new Error(d.error || '처리하지 못했습니다.');
    return d;
  }
  const nav = (sel) => { const b = document.querySelector(sel); if (b) b.click(); return !!b; }, sport = (s) => { if (S.sport !== s) setSport(s); };
  const later = (sel, n = 25) => { if (!nav(sel) && n > 0) setTimeout(() => later(sel, n - 1), 120); };
  const GO = {
    records: ['기록 화면', () => nav('#nav > button[data-view="records"]:not([data-rcfilter])') || go('records')], players: ['선수 데이터베이스', () => { GO.records[1](); setTimeout(() => later('#v-records .pg-tabs button[data-pg="pro"]'), 150); }],
    lesson: ['레슨 코치', () => { sport('tt'); go('lesson'); }], golf: ['스윙 레슨', () => { sport('golf'); go('golf'); }], golf_field: ['필드 기록', () => { sport('golf'); go('golf'); setTimeout(() => later('#golfNav button[data-gstep="field"]'), 150); }],
    caddie: ['골프 캐디', () => { sport('golf'); go('caddie'); }], caddie_rounds: ['라운드 기록', () => { sport('golf'); go('caddie'); setTimeout(() => later('#caddieNav button[data-cstep="rounds"]'), 200); }],
    ttmobile: ['휴대폰 탁구 앱 화면', () => { sport('tt'); go('ttmobile'); }], gmobile: ['휴대폰 골프 앱 화면', () => { sport('golf'); go('gmobile'); }],
  };
  const ui = mount({
    app: 'pc', root: document.body, sport: () => S.sport, hello: '프로그램 사용법, 탁구·골프 이론, 내 경기와 레슨 기록을 찾아 답합니다. 기록은 읽기만 하고 바꾸지 않습니다.',
    ex: (s) => (s === 'golf' ? ['슬라이스가 나는 이유와 연습 방법은?', '내 7번 아이언 거리는?', '최근 스윙에서 고칠 점 알려줘', '휴대폰 골프 앱은 어떻게 설치해?'] : ['백핸드 드라이브 연습 방법은?', '최근 경기 분석 보여줘', '탁구대를 자동으로 못 찾으면 어떻게 해?', '쇼츠 영상은 어디서 만들어?']),
    goName: (k) => (GO[k] ? GO[k][0] : /^[a-z][\w-]{0,30}$/.test(k || '') ? '도움말에서 보기' : ''), go: (k) => (GO[k] ? GO[k][1]() : window.TTHelp && TTHelp.open(k)), toast: (t) => (typeof snack === 'function' ? snack(t) : 0),
    api: { state: () => call({ action: 'state' }), scene: (id) => call({ action: 'scene', id }), ask: (q, scene) => call({ action: 'ask', question: q, scene, sport: S.sport, view: (document.querySelector('#shTitle') || {}).textContent || '' }), turn: (id) => call({ action: 'turn', id }), set: (k, v) => call({ action: 'config', [k]: v }), retry: (id, e) => call({ action: 'retry', id, engine: e }), rate: (id, k) => call({ action: 'rate', id, pick: k }), note: (q, a) => call({ action: 'note', question: q, answer: a, sport: S.sport }), noteOff: (id) => call({ action: 'note_off', id }), clear: () => call({ action: 'clear' }), phone: () => call({ action: 'phone' }) },
  });
  Object.assign(window.CHAT, ui);
  const askB = (cls) => `<button type="button" class="${cls}" data-askscene title="지금 보는 장면을 AI 비서에게 보여 주고 묻기">이 장면 묻기</button>`, full = document.querySelector('#v-viewer #btnFull'), stage = document.querySelector('#lsStage');
  if (full) full.insertAdjacentHTML('beforebegin', askB('ghost sm')); if (stage) stage.insertAdjacentHTML('afterend', `<div class="row wrap" data-step="analyze">${askB('ghost sm')}</div>`);
  const b = document.createElement('button'); b.type = 'button'; b.className = 'icon'; b.id = 'shChat'; b.title = 'AI 비서에게 묻기'; b.setAttribute('aria-label', 'AI 비서에게 묻기'); b.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P.chat}</svg>`;
  b.onclick = () => { ui.show(true); ui.isOpen() ? ui.close() : ui.open(); }; const h = document.querySelector('#shHelp'); if (h) h.before(b);
  new MutationObserver(() => ui.mood()).observe(document.body, { attributes: true, attributeFilter: ['data-sport'] });
})();
