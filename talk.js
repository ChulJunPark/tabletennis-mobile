// 해설 듣기: 결과 화면에서 영상을 틀면 랠리·스윙마다 해설을 무료 음성(Supertonic, 휴대폰 안에서 계산)과 자막으로 들려준다.
// 시합은 득점 직후에 말하고, 다음 랠리가 시작될 때까지 말이 안 끝나면 영상을 잠깐 멈춘다. 레슨은 치는 순간에 멈추고 코치 설명을 한다.
import { chunks, pauseAfter, spoken } from './speak.js';
export { chunks };
const BOX = 'ttm-voice-say2', OLD = 'ttm-voice-say', KEEP = 400, NEAR = 12; // 조각 보관함(앞뒤 빈 소리를 자르고 숫자를 풀어 읽은 새 조각만), 보관 개수, 미리 꺼내 둘 개수
const hash = (s) => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31 + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const sents = (t) => String(t || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).filter(Boolean);
/** 그 랠리에서 왼쪽·오른쪽에 있던 선수 이름. 게임이 바뀌면 자리가 바뀌므로 영어 이름도 한글 이름으로 짝을 찾는다 */
export const nameOf = (R, r, h, en) => { const o = R.out, b = o?.tl?.names || R.names || {}, n = (r?.names || b)[h] || ''; return en && o?.en ? o.en.names[n === b.L ? 'L' : n === b.R ? 'R' : h] : n; };
/** 처음 자리 h의 선수가 그 랠리에서 선 자리(게임이 바뀌면 반대쪽) */
export const sideOf = (R, r, h) => { const b = R.out?.tl?.names || R.names || {}, n = r?.names; return !n ? h : n.L === b[h] ? 'L' : n.R === b[h] ? 'R' : h; };
/** 그 선수의 관절만 이어 붙인 것. 자리를 바꾼 랠리에서는 반대쪽 것을 쓴다(파이썬 _coach와 같은 규칙) */
export function seriesOf(R, h) {
  const raw = R.sum?.raw; if (!raw) return []; const ral = R.out?.tl?.rallies || []; if (!ral.some((r) => r.names)) return raw[h] || [];
  const gap = (r, t) => t >= r.start && t <= r.end ? 0 : Math.min(Math.abs(t - r.start), Math.abs(t - r.end)), at = (t) => { let b = null, d = 1e9; for (const r of ral) { const g = gap(r, t); if (g < d) { d = g; b = r; } } return sideOf(R, b, h); };
  return ['L', 'R'].flatMap((k) => (raw[k] || []).filter((q) => at(q.t) === k)).sort((a, b) => a.t - b.t);
}
/** 시합에서 레슨처럼 멈춰 볼 장면: 선수마다 고칠 점을 먼저, 한 랠리에 선수당 하나, 모두 max개까지.
 *  [{id(처음 자리 = 코칭 열쇠), side(그때 화면 쪽), who, t, m, rally, good, pts}] */
export function coachScenes(R, max = 4) {
  const o = R.out, S = []; if (!o?.coach || R.old) return S; const ral = o.tl?.rallies || [];
  for (const h of ['L', 'R']) { const c = o.coach[h]; for (const p of c?.pauses || []) { const m = p[0], pts = p[2]; if (!pts?.length) continue; const r = ral.find((z) => z.n === m.rally), side = m.at || h; S.push({ id: h, side, who: c.name || nameOf(R, r, side), t: m.t, m, rally: m.rally, good: pts.every((z) => z.type === 'good' || z.type === 'drill'), pts: pts.map((z, k) => ({ ...z, num: k + 1 })) }); } }
  const seen = new Set(), pick = []; for (const g of [false, true]) for (const s of S.filter((z) => z.good === g)) { const k = s.rally + s.id; if (seen.has(k) || pick.length >= max) continue; seen.add(k); pick.push(s); }
  return pick.sort((a, b) => a.t - b.t);
}
/** 결과에서 말할 내용(PC 영상과 같은 차례). full: 시합은 느린 다시 보기까지, 레슨은 모든 스윙에서 멈춤.
 *  parts: [{text, kw, pt}], stop: 멈추고 말풍선(pts), light: 재생하면서 말함, reps: 느린 다시 보기 [{a, b, sp, parts, ...}] */
export function items(R, full, en) {
  const o = R.out, l = R.lesson, I = [];
  if (o?.lines) { const D = en && o.en ? o.en : o, ral = o.tl?.rallies || [], who = (r, h) => nameOf(R, r, h, en); D.lines.forEach((q, qi) => { if (q.replay || !q.text) return; const r = ral.find((z) => z.n === q.rally), g = full && D.lines.find((z) => z.replay && z.rally != null && z.rally === q.rally), c = g && o.cut[g.seg], n = ral.find((z) => z.start > q.t - 0.3 && z.n !== q.rally), text = full ? q.text : chunks(q.text).slice(0, 2).join(' ');
    I.push({ t: q.t, rally: q.rally, name: q.rally != null ? (en ? `Rally ${q.rally}` : `${q.rally}번 랠리`) : '', parts: [{ text, kw: en ? [] : q.kw }], wait: n ? Math.max(q.t + 0.2, n.start - 0.4) : Infinity, reps: c ? [{ a: c.start, b: c.end, sp: c.replay?.speed || 0.5, win: c.replay?.winner, who: c.replay?.winner ? who(r, c.replay.winner) : '', hit: c.replay?.hit_t, parts: [{ text: g.text, kw: en ? [] : g.kw }] }] : [] }); });
    if (full && !en) { const lim = (t, d) => { const g = R.segs?.find(([a, b]) => t >= a - 0.1 && t <= b + 0.1) || [0, 1e9]; return Math.max(g[0], Math.min(g[1] - 0.05, t + d)); }; // 레슨처럼: 느리게 보다가 치는 순간에 멈추고 몸 부위 말풍선
      for (const s of coachScenes(R)) { const it = I.find((x) => x.rally === s.rally); if (it) it.reps.push({ a: lim(s.t, -0.9), b: lim(s.t, 0.5), sp: 0.35, coach: true, id: s.id, side: s.side, win: s.side, who: s.who, t: s.t, kind: s.good ? 'good' : 'fix', cue: s.pts[0].title, sub: s.pts[0].text, pts: s.pts, lead: [{ text: `${s.who} 선수의 자세를 잠깐 볼게요.` }], parts: s.pts.map((z, k) => ({ text: z.say, pt: k })) }); } } }
  else if (l?.result?.strokes) { const S = l.result.strokes, P = l.pauses || [], lim = (t, d) => { const g = R.segs.find(([a, b]) => t >= a - 0.1 && t <= b + 0.1) || [0, 1e9]; return Math.max(g[0], Math.min(g[1] - 0.05, t + d)); };
    S.forEach((m, i) => { const p = P.find((z) => Math.abs((z[0]?.t ?? z[0]) - m.t) < 0.02), nm = `${m.n ?? i + 1}번 스윙`, sw = { m, pts: (m.bub || [['racket', m.cue || '스윙', '', m.cue_type || 'fix']]).map(([anchor, title, text, type], k) => ({ anchor, title, text, type, num: k + 1 })) };
      if (p?.[2]?.length) I.push({ t: m.t, name: nm, stop: true, m, pts: p[2].map((z, k) => ({ ...z, num: k + 1 })), parts: p[2].map((z, k) => ({ text: (k ? '' : '잠깐 멈출게요. ') + z.say, pt: k })), wait: Infinity }); else if (m.say || m.cue) { const all = { stop: true, light: false, pts: sw.pts, parts: sents(m.say || m.cue).map((text, k) => k ? { text } : { text, pt: 0, rest: 1 }) }; I.push({ t: m.t, name: nm, m, light: true, parts: sents(m.talk || m.say || m.cue).map((text) => ({ text })), wait: Infinity, all, ...(full ? all : {}) }); } });
    if (S.length && l.replays?.length) I.push({ t: lim(S[S.length - 1].t, 1.6), name: '느린 다시 보기', parts: [], wait: Infinity, reps: l.replays.map((q) => ({ ...q, a: lim(q.t, -0.9), b: lim(q.t, 0.7), sp: 0.35, coach: true, parts: [{ text: q.say }] })) }); }
  return I.sort((a, b) => a.t - b.t);
}
export const story = (R, en) => { const s = en && R.out?.en ? R.out.en.story : (R.out || R.lesson)?.story; return s ? [(s.intro.say || [])[0], ...(s.summary.cards || []).map((c) => c.say)].filter(Boolean).join(' ') : ''; };
const texts = (q) => [...(q.parts || []), ...(q.reps || []).flatMap((r) => [...(r.lead || []), ...r.parts])].flatMap((p) => chunks(p.text));

/** v: 결과 영상, ui: {cap(글, 이름), state(글), sync()}, opt: {on, full, voice} */
export function Talk(v, ui, opt) {
  let I = [], prev = 0, cur = null, held = false, run = 0, node = null, ctx = null, W = null, busy = '', bad = '', want = [], dead = false, clip0 = null, show = null, tries = 0, primed = false, stale = false, pend = null, locked = ''; const mem = new Map(), wait = new Map(), have = new Set(), gate = [], stat = { n: 0, ms: 0, sec: 0 };
  const sys = () => opt.voice === 'sys' || !!bad, key = (t) => opt.voice + (opt.en ? '|en|' : '|') + t, url = (t) => './say/' + hash(key(t)), href = (t) => new URL(url(t), location.href).href;
  /* ---- 음성 만들기: 앞으로 나올 것부터 하나씩. 만든 것은 휴대폰에 보관해 다음에는 바로 나온다 ---- */
  const box = () => caches.open(BOX).catch(() => null);
  const known = (async () => { try { caches.delete(OLD).catch(() => {}); for (const q of await (await box())?.keys() || []) have.add(q.url); } catch (e) {} })(); // 이미 만들어 둔 조각 목록(내용은 필요할 때만 읽는다)
  async function saved(t) { const r = await (await box())?.match(url(t)); if (!r) return null; const b = await r.arrayBuffer(); return { sr: +r.headers.get('x-sr'), a: new Int16Array(b) }; }
  async function put(t, c) { try { const b = await box(); if (!b) return; await b.put(url(t), new Response(c.a.buffer.slice(0), { headers: { 'x-sr': String(c.sr) } })); have.add(href(t)); const k = await b.keys(); for (const q of k.slice(0, Math.max(0, k.length - KEEP))) { await b.delete(q); have.delete(q.url); } } catch (e) { console.warn(e); } }
  const settle = (t, c) => { if (c) mem.set(key(t), c); for (const f of wait.get(key(t)) || []) f(c); wait.delete(key(t)); };
  function fail(m) { // 한 번은 다시 해 본다. 그래도 안 되면 휴대폰 기본 음성으로 바꾸고 화면에 알린다
    W?.terminate(); W = null; busy = ''; if (tries++ < 1 && !dead) { ui.state('해설 음성을 다시 준비합니다…'); setTimeout(pump, 700); return; }
    bad = m; for (const L of wait.values()) for (const f of L) f(null); wait.clear(); ui.state();
  }
  function work() {
    if (W) return W; W = new Worker(new URL('./voice.js', import.meta.url), { type: 'module' }); W.onerror = (e) => fail(e.message || '시작하지 못함');
    W.onmessage = ({ data: d }) => { if (d.say) { ui.state(d.say); return; } if (d.err) return fail(d.err); const t = W.t; busy = ''; tries = 0; const a = Int16Array.from(d.one, (x) => Math.max(-1, Math.min(1, x)) * 32767), c = { sr: d.sr, a }; stat.n++; stat.ms += d.ms || performance.now() - W.t0; stat.sec += a.length / d.sr; settle(t, c); put(t, c).then(() => ui.state()); ui.state(); pump(); }; return W;
  }
  const order = () => { const up = I.filter((q) => q === cur || q.t > prev - 0.05); return [...new Set([...up, ...I.filter((q) => !up.includes(q))].flatMap(texts))]; };
  let pumping = false; async function pump() {
    if (pumping || busy || sys() || dead || !(opt.on || want.length)) return; pumping = true;
    try { await known; let i = 0; for (const t of [...want, ...order()]) { const k = key(t), near = i++ < NEAR + want.length; if (mem.has(k)) continue; if (have.has(href(t))) { if (!near && !wait.has(k)) continue; const c = await saved(t); if (c) { settle(t, c); continue; } have.delete(href(t)); } if (dead || sys() || busy) break; busy = t; const w = work(); w.t = t; w.t0 = performance.now(); w.postMessage({ one: t, voice: opt.voice, lang: opt.en ? 'en' : 'ko' }); break; } } catch (e) { console.warn(e); } finally { pumping = false; }
    if (mem.size > 60) for (const k of [...mem.keys()].slice(0, mem.size - 60)) mem.delete(k);
  }
  const clip = (t) => mem.has(key(t)) ? mem.get(key(t)) : sys() ? null : new Promise((ok) => { const k = key(t); wait.set(k, [...(wait.get(k) || []), ok]); pump(); });
  /* ---- 소리 내기 ---- */
  const AC = window.AudioContext || window.webkitAudioContext, open = () => { if (ctx?.state === 'running' || sys()) for (const f of gate.splice(0)) f(true); };
  function unlock() { // 아이폰은 손으로 누른 순간에만 소리를 켤 수 있다. 화면 어디를 눌러도 불린다
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch {} // 무음 스위치가 켜져 있어도 해설이 들리게
    try { if (ctx && (ctx.state === 'closed' || (stale && !node))) { ctx.close?.().catch(() => {}); ctx = null; } stale = false; if (!ctx && AC) ctx = new AC(); if (ctx && ctx.state !== 'running') ctx.resume?.().then(open, () => {}); } catch (e) { console.warn(e); }
    if (sys() && window.speechSynthesis && !primed) { primed = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {} }
    open();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') stale = true; }); // 다른 앱에 다녀오면 소리 장치가 죽어 있는 일이 있어, 다음에 누를 때 새로 연다
  /** 소리가 실제로 나갈 수 있는지 본다. 꺼져 있으면 영상을 멈추고 화면을 눌러 달라고 한 뒤 기다린다(소리 없이 자막만 지나가지 않게) */
  async function sound(me, name) {
    const s = sys(); if (s ? !window.speechSynthesis : !AC) return false; if (!s) { try { if (!ctx || ctx.state === 'closed') ctx = new AC(); if (ctx.state !== 'running') await Promise.race([ctx.resume?.().catch(() => {}), nap(0.3)]); } catch (e) { return false; } if (ctx.state === 'running') return true; } else if (primed) return true;
    if (!clip0) hold(); locked = '소리가 꺼져 있습니다. 화면을 한 번 눌러 주세요.'; ui.cap(locked, name); ui.state(); const ok = await Promise.race([new Promise((r) => gate.push(r)), nap(25).then(() => false)]); locked = ''; ui.state(); return run === me && !!ok;
  }
  let vol = null, mute = null; function duck(on) { // 말하는 동안 영상 소리를 줄인다. 아이폰은 소리 크기를 바꿀 수 없어 잠깐 끈다
    if (on) { if (vol != null || mute != null) return; const o = v.volume; v.volume = o * 0.2; if (Math.abs(v.volume - o * 0.2) < 0.01) vol = o; else { mute = v.muted; v.muted = true; } }
    else { if (vol != null) v.volume = vol; if (mute != null) { const p = !v.paused; v.muted = mute; if (p) setTimeout(() => { if (v.paused && !v.ended && !held && opt.on) { v.muted = true; v.play().catch(() => {}); } }, 120); } vol = mute = null; }
  }
  const play = (c) => new Promise((ok) => { let end = 0, tm = 0; const fin = () => { if (end) return; end = 1; clearTimeout(tm); if (node === n) node = null; ok(); }; let n = null; try { const b = ctx.createBuffer(1, c.a.length, c.sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = c.a[i] / 32768; n = node = ctx.createBufferSource(); n.buffer = b; n.connect(ctx.destination); tm = setTimeout(fin, b.duration * 1000 + 1200); n.onended = fin; n.stopNow = () => { try { n.stop(); } catch {} fin(); }; n.start(); } catch (e) { console.warn(e); tm = setTimeout(fin, c.a.length / c.sr * 1000); } });
  const native = (t) => new Promise((ok) => { const S = window.speechSynthesis, ko = S?.getVoices().filter((x) => (opt.en ? /^en/i : /^ko/i).test(x.lang)); let end = 0; const fin = () => { if (end) return; end = 1; clearTimeout(tm); ok(); }, tm = setTimeout(fin, t.length * (S ? 260 : 115) + (S ? 3500 : 600)); const u = S ? new SpeechSynthesisUtterance(t) : null; node = { u, stopNow() { S?.cancel(); fin(); } }; if (!S) return; u.lang = opt.en ? 'en-US' : 'ko-KR'; u.voice = ko?.find((x) => /yuna|유나|samantha|premium|enhanced|google/i.test(x.name)) || ko?.[0] || null; u.rate = 1.05; u.onend = fin; u.onerror = () => { clearTimeout(tm); setTimeout(fin, t.length * 115); }; S.speak(u); });
  function unclip(to) { if (!clip0) return; const c = clip0; clip0 = null; v.playbackRate = 1; v.muted = c.muted; if (to !== false) { prev = c.back; skip = 1; v.currentTime = c.back; } }
  let skip = 0, next = null; function halt() { run++; next = null; pend = null; for (const f of gate.splice(0)) f(false); node?.stopNow?.(); node = null; duck(false); unclip(); cur = null; show = null; ui.cap(''); }
  function hold() { if (!held && !v.paused) { held = true; v.pause(); } }
  const now = () => performance.now() / 1000, nap = (s) => new Promise((r) => setTimeout(r, s * 1000)), sought = (t) => new Promise((ok) => { const tm = setTimeout(ok, 1500); v.addEventListener('seeked', () => { clearTimeout(tm); ok(); }, { once: true }); v.currentTime = t; });
  const hop = (me) => { if (!pend || !cur?.light) return false; const q = pend; pend = null; setTimeout(() => { if (run === me) start(q); }, 0); return true; }; // 말하는 사이 다음 스윙이 지나갔다: 남은 말은 접고 그 스윙으로 넘어간다
  async function say(parts, name, me, quiet) { // 한 덩어리씩: 음성이 덜 됐으면 영상을 멈추고 기다린다
    for (const p of parts) { let first = true; for (const t of chunks(p.text)) { const h0 = held; let c = clip(t);
      if (c instanceof Promise) { const q = await Promise.race([c, nap(0.15).then(() => 0)]); if (run !== me) return false; if (q !== 0) c = q; else { if (!clip0) hold(); ui.cap('해설 음성을 만들고 있습니다…', name); c = await c; if (run !== me) return false; } } // 보관해 둔 조각은 금방 오므로 영상을 멈추지 않는다
      const on = await sound(me, name); if (run !== me) return false; if (!clip0 && !h0 && held && !cur?.stop && !cur?.summary) { await v.play().catch(() => {}); held = false; if (run !== me) return false; }
      if (first) { first = false; if (show) { if (p.pt != null) for (let i = p.pt; i <= (p.rest ? show.pts.length - 1 : p.pt); i++) show.at[i] ??= now(); if (p.kw?.length) show.kw = { ws: p.kw, at: now() }; } } ui.cap(quiet ? '' : t, name); duck(true); await (!on ? nap(c ? c.a.length / c.sr : spoken(t)) : c ? play(c) : native(t)); if (run !== me) return false;
      if (hop(me)) return false; await nap(pauseAfter(t)); if (run !== me || hop(me)) return false; } await nap(p.pt != null ? 0.35 : 0); if (run !== me) return false; } return true;
  }
  /** 느린 다시 보기: 해설이 끝날 때까지 같은 장면을 되풀이한다 */
  async function slow1(q, r, me, first) {
    if (first) { held = true; v.pause(); clip0 = { back: v.currentTime, muted: v.muted }; v.muted = true; } Object.assign(clip0, { a: r.a, b: r.b, n: 0, at: now() }); show = { mode: 'replay', rep: r, at: [] }; await sought(r.a); if (run !== me) return false; v.playbackRate = r.sp; await v.play().catch(() => {}); if (run !== me) return false;
    if (r.pts) { // 시합의 코치 장면: 느리게 보다가 치는 순간에 멈추고 말풍선으로 설명한다
      if (!(await say(r.lead, q.name, me))) return false; const t0 = now(); while (!(v.currentTime >= r.t - 0.04 && v.currentTime < r.t + 0.3) && now() - t0 < 9 && !v.paused) { await nap(0.03); if (run !== me) return false; }
      v.pause(); await sought(r.t); if (run !== me) return false; show = { mode: 'pause', rep: r, pts: r.pts, at: [], t0: now() }; ui.sync(); return say(r.parts, q.name, me, opt.pose !== false); } // 관절 표시를 꺼 두었으면 말풍선이 없으니 자막으로 보여 준다
    if (!(await say(r.parts, q.name, me, r.coach))) return false; while (!clip0.n) { await nap(0.05); if (run !== me) return false; if (v.paused && now() - clip0.at > 12) break; } v.pause(); return true;
  }
  const fit = (q) => { const nx = I.find((x) => x.t > q.t + 0.02), room = nx ? (nx.t - Math.max(q.t, v.currentTime)) / (v.playbackRate || 1) : 9; let k = 1, s = spoken(q.parts[0]?.text || ''); while (k < q.parts.length && s + spoken(q.parts[k].text) <= room + 0.2) s += spoken(q.parts[k++].text); return q.parts.slice(0, k); }; // 적어도 첫 문장(코치 한마디)은 읽는다
  async function start(q) {
    halt(); const me = ++run; cur = q; if (q.stop) hold(); show = q.stop ? { mode: 'pause', pts: q.pts, at: [], t0: now() } : { mode: 'play', at: [], talk: q.m }; ui.sync(); pump(); if (!(await say(q.light && !q.stop ? fit(q) : q.parts, q.name, me, !!q.m?.bub))) return;
    for (const [i, r] of (q.reps || []).entries()) if (!(await slow1(q, r, me, !i))) return; if (clip0) { const b = clip0.back; unclip(false); prev = b; await sought(b); if (run !== me) return; }
    cur = show = null; node = null; duck(false); ui.cap(''); const back = held; if (back && !v.ended && v.currentTime < (v.duration || 1e9) - 0.12) await v.play().catch(() => {}); held = false; ui.sync(); if (next) start(next); // 영상이 끝난 뒤 남은 느린 다시 보기
  }
  return {
    get busy() { return !!cur; }, get held() { return held; }, get bad() { return bad; }, get count() { return I.length; }, unlock, hold, pump,
    /** 화면에 보일 준비 상태 */
    get note() { if (locked) return locked; if (!opt.on || sys() || !I.length) return ''; const L = order(), n = L.filter((t) => mem.has(key(t)) || have.has(href(t))).length; return n < L.length ? `해설 음성 준비 ${n}/${L.length}` : ''; },
    load(R) { dead = false; halt(); held = false; I = items(R, opt.full, opt.en); prev = v.currentTime; want = []; this.R = R; if (opt.on) pump(); },
    /** 재생 중 매 화면. 지나친 해설이 있으면 말한다. 영상을 멈춰야 하면 true */
    tick(t) {
      if (clip0) { if (t >= clip0.b - 0.03) { clip0.n++; v.currentTime = clip0.a; } return 'clip'; } if (!opt.on || !I.length) { prev = t; return false; } const n = I.filter((q) => q.t > prev && q.t <= t).pop(); prev = t;
      if (cur?.summary) return false; if (cur && !cur.light && (t >= cur.wait || n)) { if (n) prev = n.t - 0.001; hold(); return true; } if (n && cur?.light) { pend = n; if (n.light) return false; hold(); return true; } if (n) { start(n); return held; } return false; // 말하는 중에 다음 것이 왔다: 지금 읽는 조각은 끝까지 읽고 넘어간다(멈춰 설명할 곳이면 그 장면에서 기다린다)
    },
    /** 사용자가 다른 곳으로 옮겼다 */
    seek(t) { if (skip) { skip = 0; return; } if (held || clip0 || (cur && Math.abs(t - prev) < 0.3)) return; if (cur && !cur.summary) halt(); prev = t - 0.001; if (opt.on) pump(); },
    /** 목록에서 누른 스윙은 '간단히'여도 멈추고 끝까지 설명한다 */
    jump(t) { this.stop(); const q = I.find((x) => Math.abs(x.t - t) < 0.02); if (q?.all) Object.assign(q, q.all); },
    ended() { const n = I.filter((q) => q.t > prev).pop(); if (!opt.on || !n || cur?.summary) return; prev = Infinity; if (cur) next = n; else start(n); },
    stop() { halt(); held = false; want = []; ui.sync(); },
    async summary() { this.stop(); unlock(); const t = story(this.R, opt.en); if (!t) return; v.pause(); const me = ++run; cur = { summary: true }; want = chunks(t); ui.sync(); pump(); const ok = await say([{ text: t }], opt.en ? 'Summary' : '전체 정리', me); if (!ok) return; want = []; cur = null; held = false; duck(false); ui.cap(''); ui.sync(); },
    retry() { bad = ''; tries = 0; }, close() { this.stop(); dead = true; W?.terminate(); W = null; busy = ''; for (const L of wait.values()) for (const f of L) f(null); wait.clear(); mem.clear(); },
    /** 지금 화면에 겹쳐 그릴 설명 */
    get view() { if (!show) return null; const n = now(); return { mode: show.mode, rep: show.rep, talk: show.talk, kw: show.kw && { ws: show.kw.ws, e: n - show.kw.at }, dark: show.mode === 'pause', pts: show.pts?.map((p, i) => ({ ...p, age: show.at[i] != null ? n - show.at[i] : -1 })), e: n - (show.t0 || n) }; },
    get dbg() { return { cur, held, prev, mem: mem.size, busy, bad, n: I.length, have: have.size, stat, ctx: ctx?.state, locked, pend: !!pend }; },
  };
}
