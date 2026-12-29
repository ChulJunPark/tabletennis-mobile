// 탁구 앱의 스윙 비교 자료: 레슨을 분석할 때 스윙마다 관절을 작게 잘라 폰에 남긴다. 화면은 swingcmp_m.js, 계산은 분석 두뇌(phone.py의 swingcmp).
// 전체 관절·원본 영상은 남기지 않는다. 대표 스윙 몇 개만 사람 둘레 장면을 함께 남겨 다른 날에도 영상 위에 겹쳐 볼 수 있다.
import { think } from './think.js';
import { camAt, toRef } from './track.js';
const KN = { drive: '드라이브', smash: '스매시', cut: '커트', knuckle: '너클', push: '푸시', block: '블록' }, SN = { FH: '포핸드', BH: '백핸드' }, MAX = 60; // 레슨 60번까지
const db = () => new Promise((ok, no) => { const q = indexedDB.open('ttm-cmp', 1); q.onupgradeneeded = () => { q.result.createObjectStore('s', { keyPath: 'id' }); q.result.createObjectStore('f'); }; q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const tx = async (st, mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(st, mode), q = f(t.objectStore(st)); t.oncomplete = () => { d.close(); ok(q?.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error || new Error('저장하지 못했습니다.')); }; }); };
const kindOf = (w) => `${SN[w.m.side] || ''} ${KN[w.m.kind] || ''}`.trim() || '스윙';
const span = (id) => IDBKeyRange.bound(`${id}:`, `${id}:\uffff`);
export const drop = async (id) => { try { await tx('s', 'readwrite', (s) => s.delete(id)); await tx('f', 'readwrite', (s) => s.delete(span(id))); } catch (e) { console.warn(e); } };

const listOf = (r, films) => ({ id: `tt:${r.id}`, date: r.date, title: r.title, video: r.video, swings: r.swings.map((w) => ({ id: `tt:${r.id}:${w.n}`, n: w.n, t: w.m.t, kind: kindOf(w), speed: w.m.racket_speed, good: w.good, bad: w.bad, film: films?.has(`${r.id}:${w.n}`) })) });

/** 분석 직후: 스윙 관절을 남긴다. 스윙이 없으면 아무것도 안 한다 */
export async function save(R, name, date) {
  const c = R.lesson?.cmp; if (R.lesson) delete R.lesson.cmp; if (!c?.swings?.length) return null;
  const r = { id: R.id, at: R.at, date, title: name === '레슨생' || !name ? '레슨' : `${name} 레슨`, who: name || '레슨생', video: R.video, ...c }; await tx('s', 'readwrite', (s) => s.put(r));
  const k = await tx('s', 'readonly', (s) => s.getAllKeys()); for (const id of k.slice(0, Math.max(0, k.length - MAX))) await drop(id); return r;
}
/** 장면을 남길 대표 스윙: 추천 짝에 쓰이는 것(보통 스윙, 가장 좋은·아쉬운 스윙) */
function picks(r) {
  const G = {}; for (const w of r.swings) (G[kindOf(w)] ||= []).push(w); const L = Object.entries(G).sort((a, b) => b[1].length - a[1].length), o = new Set(), v = (w) => w.m.racket_speed || 0; for (const [, g] of L.slice(0, 2)) o.add([...g].sort((a, b) => v(a) - v(b))[g.length >> 1]);
  const top = L.slice().sort((a, b) => b[0].endsWith('드라이브') - a[0].endsWith('드라이브') || b[1].length - a[1].length)[0]?.[1] || [], q = [...top].sort((a, b) => a.good - a.bad - b.good + b.bad || v(a) - v(b)); if (q.length > 1) { o.add(q[0]); o.add(q.at(-1)); } return [...o];
}
/** 스윙 하나의 장면을 사람 둘레만 잘라 남긴다. A: {src, S, W, H} */
async function shootOne(r, w, A, cam) {
  const z = new Int16Array(Uint8Array.from(atob(w.b), (c) => c.charCodeAt(0)).buffer), n = w.k, T = Array.from({ length: n }, (_, i) => w.t0 + z[z.length - n + i] / 5000); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < n * 24; i++) if (z[i * 3 + 2] > 300) { const x = z[i * 3] / 8, y = z[i * 3 + 1] / 8; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 < x0) return false;
  const pad = 0.22 * Math.max(x1 - x0, y1 - y0); x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad)); x1 = Math.min(r.W, Math.ceil(x1 + pad)); y1 = Math.min(r.H, Math.ceil(y1 + pad * .6)); const rect = [x0, y0, x1 - x0, y1 - y0], k = Math.min(1.5, 860 / Math.max(rect[2], rect[3])), c = document.createElement('canvas'), f = document.createElement('canvas'); c.width = Math.round(rect[2] * k); c.height = Math.round(rect[3] * k); f.width = r.W; f.height = r.H; const x = c.getContext('2d', { alpha: false }), fx = f.getContext('2d', { alpha: false }), J = new Array(n).fill(null);
  for await (const fr of A.src.frames(Math.max(0, T[0] - .02), T[n - 1] + .02, 62)) { let j = 0; for (let i = 1; i < n; i++) if (Math.abs(T[i] - fr.t) < Math.abs(T[j] - fr.t)) j = i; const e = Math.abs(T[j] - fr.t); if (e > .035 || (J[j] && J[j].e <= e)) continue;
    fr.draw(fx, 0, 0, r.W * A.S, r.H * A.S, r.W, r.H); const M = camAt(cam, fr.t), o = toRef(M, 0, 0), u = toRef(M, 1000, 0), v = toRef(M, 0, 1000); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0a1020'; x.fillRect(0, 0, c.width, c.height); x.setTransform(k * (u[0] - o[0]) / 1000, k * (u[1] - o[1]) / 1000, k * (v[0] - o[0]) / 1000, k * (v[1] - o[1]) / 1000, k * (o[0] - x0), k * (o[1] - y0)); x.drawImage(f, 0, 0);
    J[j] = { e, b: await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .74)) }; }
  let any = J.find(Boolean); if (!any) return false; const idx = [0], P = []; for (const q of J) { any = q || any; const b = new Uint8Array(await any.b.arrayBuffer()); P.push(b); idx.push(idx.at(-1) + b.length); } const jpg = new Uint8Array(idx.at(-1)); P.forEach((b, i) => jpg.set(b, idx[i])); c.width = f.width = 0;
  await tx('f', 'readwrite', (s) => s.put({ rect, idx, jpg: jpg.buffer, T }, `${r.id}:${w.n}`)); return true;
}
export async function shoot(r, A, cam) { for (const w of picks(r)) try { await shootOne(r, w, A, cam); } catch (e) { console.warn(e); if (/quota/i.test(e?.name + e?.message)) break; } }

/** swingcmp_m.js에 넘기는 자료 창구. now(): 지금 열려 있는 영상 {id, src, S, cam} 또는 null */
export function source(now) {
  let all = [], films = new Set(); const get = (id) => { const [, i, n] = id.split(':'), r = all.find((x) => x.id === +i), s = r?.swings.find((w) => w.n === +n); if (!s) throw new Error('그 스윙의 기록을 찾지 못했습니다.'); return { id, s, date: r.date, fps: r.fps, W: r.W, H: r.H, hand: r.hand, occ: r.occ, height: r.height }; };
  return { sport: 'tt', need: (n) => n ? '스윙이 하나뿐입니다. 레슨 영상을 하나 더 분석해 주세요.' : '아직 겹쳐 볼 스윙이 없습니다. 홈의 레슨에서 영상을 분석하면 그때부터 스윙이 여기에 모입니다. 이 기능이 생기기 전에 분석한 레슨은 관절 자료가 남아 있지 않아 영상을 한 번 더 분석해야 합니다.',
    async people() { all = await tx('s', 'readonly', (s) => s.getAll()); films = new Set(await tx('f', 'readonly', (s) => s.getAllKeys())); const m = new Map(); for (const r of all.slice().reverse()) m.set(r.who, (m.get(r.who) || 0) + r.swings.length); return [...m].map(([id, n]) => ({ id, name: id, n })); },
    async list(who) { const L = all.filter((r) => r.who === who).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id).map((r) => listOf(r, films)); return { sessions: L, suggest: (await think({ job: 'swingcmp', sessions: L })).suggest }; },
    pair: (a, b, flip) => think({ job: 'swingcmp', a: get(a), b: get(b), flip }),
    async reel(w, say) { const [, i, n] = w.key.split(':'), k = `${i}:${n}`, r = all.find((x) => x.id === +i), o = now(); let f = await tx('f', 'readonly', (s) => s.get(k)); if (!f && o?.id === +i) { say('이 스윙의 영상 장면을 꺼내는 중입니다.'); if (await shootOne(r, r.swings.find((x) => x.n === +n), o, o.cam)) { films.add(k); f = await tx('f', 'readonly', (s) => s.get(k)); } } if (!f) return null;
      const at = w.t.map((t) => { let j = 0; for (let q = 1; q < f.T.length; q++) if (Math.abs(f.T[q] - t) < Math.abs(f.T[j] - t)) j = q; return j; }); return { rect: f.rect, n: at.length, blob: (q) => new Blob([f.jpg.slice(f.idx[at[q]], f.idx[at[q] + 1])], { type: 'image/jpeg' }) }; } };
}
export const count = async () => { try { return await tx('s', 'readonly', (s) => s.count()); } catch { return 0; } };
export const has = async (id) => { try { return !!(await tx('s', 'readonly', (s) => s.getKey(id))); } catch { return false; } };
