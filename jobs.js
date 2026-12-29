// 앱을 닫아도 이어지는 영상 만들기(탁구·골프 앱 공용).
//  1) 폰 안 보관함: 만드는 중인 일과 이미 만든 부분을 IndexedDB에 둔다. 앱 판이 바뀌어도 이름은 그대로 둘 것.
//  2) PC에 맡기기: 일감을 조각으로 내 구글 드라이브 전달함(유튜브 링크 분석과 같은 스크립트)에 올리면, 켜져 있는 PC 프로그램이 만들어 돌려준다.
//     아이폰은 닫힌 웹 앱의 계산을 멈추고 Background Fetch·Background Sync도 지원하지 않는다(2026-12 확인). 그래서 완전히 닫아도 계속되는 길은 2)뿐이다.
const flat = async (v) => v instanceof Blob ? { _raw: await v.arrayBuffer(), type: v.type } : v, back = (v) => v?._raw ? new Blob([v._raw], { type: v.type }) : v;
export function box(name) { // 열쇠 → 값 보관함
  let D = null; const open = () => D ||= new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('b'); r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { D = null; }; ok(r.result); }; r.onerror = () => { D = null; no(r.error); }; });
  const go = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('b', mode), q = f(t.objectStore('b')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('저장하지 못했습니다.')); }); };
  const tx = async (m, f) => { try { return await go(m, f); } catch (e) { if (e?.name !== 'InvalidStateError' && !/connection/i.test(e?.message || '')) throw e; D = null; return go(m, f); } }; // 아이폰은 앱을 다녀오면 연결이 끊겨 있을 때가 있다
  return {
    get: async (k) => back(await tx('readonly', (s) => s.get(k))), del: (k) => tx('readwrite', (s) => s.delete(k)), keys: () => tx('readonly', (s) => s.getAllKeys()),
    put: async (k, v) => { try { return await tx('readwrite', (s) => s.put(v, k)); } catch (e) { if (/quota/i.test(e.name + e.message) || !(v instanceof Blob)) throw e; const f = await flat(v); return tx('readwrite', (s) => s.put(f, k)); } }, // 파일 덩어리를 그대로 못 넣는 브라우저
    clear: (test) => tx('readwrite', (s) => { const r = s.openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return; if (test(c.key)) c.delete(); c.continue(); }; }),
  };
}
export const shown = () => document.hidden ? new Promise((ok) => { const f = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', f); ok(); } }; document.addEventListener('visibilitychange', f); }) : Promise.resolve();
export const busyMark = (on) => { const b = window.__busy ||= new Set(); on ? b.add('film') : b.delete('film'); }; // 자동 새 판 적용(upd.js)이 이 표시를 보고 기다린다

/** 영상에서 쓸 구간만 다시 압축하지 않고 담는다(시각은 원본 그대로). 줄지 않거나 담을 수 없으면 원본을 돌려준다 */
export async function compact(file, ranges, on = () => {}) {
  const R = ranges.map(([a, b]) => [Math.max(0, a - 0.4), b + 0.4]).sort((p, q) => p[0] - q[0]).reduce((o, r) => { const l = o[o.length - 1]; if (l && r[0] <= l[1] + 1.5) l[1] = Math.max(l[1], r[1]); else o.push([...r]); return o; }, []);
  try {
    const MB = await import('./vendor/mediabunny.min.mjs'), inp = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS }), v = await inp.getPrimaryVideoTrack(), a = await inp.getPrimaryAudioTrack().catch(() => null), dur = await v.computeDuration(), use = R.reduce((n, [p, q]) => n + Math.min(q, dur) - p, 0); if (use > dur * 0.85 || file.size * use / dur > 400e6) return file;
    const target = new MB.BufferTarget(), out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target }), vs = new MB.EncodedVideoPacketSource(v.codec), as = a?.codec === 'aac' ? new MB.EncodedAudioPacketSource('aac') : null; out.addVideoTrack(vs, { rotation: v.rotation }); if (as) out.addAudioTrack(as); await out.start();
    const vk = new MB.EncodedPacketSink(v), ak = as && new MB.EncodedPacketSink(a), vc = await v.getDecoderConfig(), ac = as && await a.getDecoderConfig(); let v1 = true, a1 = true, done = 0, seq = -1, at = -1e9;
    for (const [p, q] of R) {
      const k = await vk.getKeyPacket(p, { verifyKeyPackets: true }) || await vk.getFirstPacket(); let over = 0; if (!k) continue; // 바로 앞 기준 화면부터, 앞 구간에서 이미 담은 것은 건너뛰고
      for await (const c of vk.packets(k)) { if (c.sequenceNumber <= seq || c.timestamp < k.timestamp) continue; if (c.timestamp > q && (c.type === 'key' || ++over > 8)) break; await vs.add(c, v1 ? { decoderConfig: vc } : undefined); v1 = false; seq = c.sequenceNumber; }
      if (as) { const s = await ak.getPacket(k.timestamp) || await ak.getFirstPacket(); if (s) for await (const c of ak.packets(s)) { if (c.timestamp <= at) continue; if (c.timestamp > q) break; await as.add(c, a1 ? { decoderConfig: ac } : undefined); a1 = false; at = c.timestamp; } }
      on((done += q - p) / use);
    }
    await out.finalize(); const b = new Blob([target.buffer], { type: 'video/mp4' }); return b.size && b.size < file.size * 0.92 ? b : file;
  } catch (e) { console.warn('구간만 담지 못해 원본을 씁니다', e); return file; }
}

/* ---------- 묶음: [길이 4바이트][설명 JSON][파일들] ---------- */
export function pack(head, files) { const j = new TextEncoder().encode(JSON.stringify({ ...head, files: files.map(({ name, blob }) => ({ name, size: blob.size, type: blob.type })) })), n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, j.length, true); return new Blob([n, j, ...files.map((f) => f.blob)]); }
export async function unpack(b) { const n = new DataView(await b.slice(0, 4).arrayBuffer()).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(await b.slice(4, 4 + n).arrayBuffer())); let p = 4 + n; const files = {}; for (const f of h.files) { files[f.name] = b.slice(p, p + f.size, f.type); p += f.size; } if (p !== b.size) throw new Error('받은 파일이 온전하지 않습니다.'); return { head: h, files }; }
/** 숫자 배열(Float32Array 등)이 든 분석 결과를 글로 바꾸고 되돌린다 */
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, un64 = (t) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t); const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export const toText = (o) => JSON.stringify(o, function (k, v) { const w = this[k]; if (ArrayBuffer.isView(w)) return { _ta: w.constructor.name, d: b64(new Uint8Array(w.buffer, w.byteOffset, w.byteLength)) }; if (Array.isArray(w)) { const x = Object.keys(w); if (x.length > w.length && x.slice(w.length).some((q) => isNaN(q))) return { _ar: [...w], x: Object.fromEntries(x.filter((q) => isNaN(q)).map((q) => [q, w[q]])) }; } return typeof w === 'number' && !Number.isFinite(w) ? { _nf: String(w) } : v; }); // 배열에 덧붙인 표시(예: virt)와 무한대도 지킨다
export const fromText = (t) => JSON.parse(t, (k, v) => v && typeof v === 'object' ? v._ta ? new self[v._ta](un64(v.d).slice().buffer) : v._ar ? Object.assign(v._ar, v.x) : v._nf ? Number(v._nf) : v : v);

/* ---------- PC에 맡기기 ---------- */
const CHUNK = 4 * 1024 * 1024; export const MAX = 500e6, KEEP = 23 * 3600e3;
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => 'abcdefghijklmnopqrstuvwxyz0123456789'[v % 36]).join('');
export async function call(d, yt, tries = 1) {
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(d.u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: d.k, yt }), redirect: 'follow', credentials: 'omit', cache: 'no-store' }); if (!r.ok) throw new Error('드라이브 응답 ' + r.status);
      let j; try { j = await r.json(); } catch { throw new Error('드라이브 스크립트의 답을 읽지 못했습니다.'); }
      if (!j.ok) throw Object.assign(new Error(j.error === 'key' ? '드라이브 연결 암호가 다릅니다. PC에서 연결 코드를 다시 받아 주세요.' : j.error === 'size' || j.error === 'op' ? '드라이브 스크립트가 예전 것입니다. PC 프로그램의 휴대폰 앱 화면에서 유튜브 링크 분석 안내대로 스크립트를 새로 붙여 넣어 주세요.' : '드라이브 스크립트 오류: ' + j.error), { code: j.error || 'fail' }); return j;
    } catch (e) { if (e.code || k + 1 >= tries) { if (/Failed to fetch|Load failed|NetworkError/.test(e.message)) e.message = '드라이브에 연결하지 못했습니다. 인터넷을 확인해 주세요.'; throw e; } await new Promise((r) => setTimeout(r, 1500 * (k + 1))); }
  }
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const URLF = (f) => 'https://www.youtube.com/ttfilm?f=' + f; // 전달함 스크립트가 받는 주소 꼴(비서의 질문과 같은 방법). 실제로 열리는 주소가 아니다
/** PC 프로그램이 켜져 있고 영상 만들기를 맡을 수 있는지 먼저 묻는다(큰 파일을 올리기 전에) */
export async function pcReady(d, say = () => {}, stopped = () => false) {
  const h = await call(d, { op: 'hello' }, 2), off = 'PC 프로그램이 꺼져 있습니다. PC에서 run_studio.bat을 켠 뒤 다시 눌러 주세요.'; if (!h.pc || h.now - h.pc > 90e3) throw new Error(off); say('PC 프로그램을 확인하는 중입니다.');
  const id = newId(), drop = () => call(d, { op: 'drop', id }).catch(() => {}); await call(d, { op: 'ask', id, url: URLF('hello00000') }, 2);
  for (let t = 0; t < 45; t += 2.5) { await nap(2500); if (stopped()) { drop(); throw new Error('중지'); } const j = (await call(d, { op: 'look', id }, 2)).job; if (j?.st === 'done') { drop(); return j.text || ''; } if (j?.st === 'fail') { drop(); throw new Error(/링크가 아닙니다/.test(j.text) ? 'PC 프로그램이 예전 판입니다. PC에서 run_studio.bat을 닫았다 다시 켜 주세요.' : j.text); } }
  drop(); throw new Error(off);
}
/** 묶음을 올리고 맡긴다. st = {id, fids}는 save()로 그때그때 보관해, 올리다 끊겨도 남은 조각부터 올린다 */
export async function send(d, blob, st, save, on, stopped = () => false) {
  if (blob.size > MAX) throw new Error(`보낼 자료가 ${Math.round(blob.size / 1e6)}MB로 너무 큽니다(${MAX / 1e6}MB까지). 휴대폰에서 만들거나 짧은 구간으로 분석해 주세요.`);
  const n = Math.ceil(blob.size / CHUNK); let next = 0, ok = st.fids.filter(Boolean).length; const one = async () => { while (next < n) { const i = next++; if (st.fids[i]) continue; if (stopped()) throw new Error('중지'); const u = new Uint8Array(await blob.slice(i * CHUNK, (i + 1) * CHUNK).arrayBuffer()); st.fids[i] = (await call(d, { op: 'put', id: st.id, i, b64: b64(u) }, 5)).fid; await save(); on(++ok / n); } };
  on(ok / n); await Promise.all([one(), one(), one()]); if (stopped()) throw new Error('중지');
  const m = await call(d, { op: 'put', id: st.id, i: 399, b64: JSON.stringify({ size: blob.size, files: st.fids }) }, 4); await call(d, { op: 'ask', id: st.id, url: URLF(m.fid) }, 4);
}
/** 다 된 결과를 받아 붙인다 */
export async function take(d, id, job, on, stopped = () => false) {
  const n = job.n, P = new Array(n); let next = 0, got = 0; const one = async () => { while (next < n) { const i = next++; if (stopped()) throw new Error('중지'); P[i] = new Blob([un64((await call(d, { op: 'get', id, i }, 4)).b64)]); on(++got / n); } };
  await Promise.all([one(), one(), one()]); const b = new Blob(P); if (b.size !== job.size) throw new Error('받은 영상 크기가 맞지 않습니다.'); return unpack(b);
}
export const look = async (d, id) => { const r = await call(d, { op: 'look', id }, 2); return { job: r.job, off: !r.pc || r.now - r.pc > 90e3 }; };
export const drop = (d, id) => call(d, { op: 'drop', id }, 2).catch(() => {});
