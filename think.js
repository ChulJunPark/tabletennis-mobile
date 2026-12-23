// 분석 두뇌(brain.js)에 일을 맡기고 답을 받는다.
let W = null, n = 0; const wait = new Map();
function up() { if (W) return W; W = new Worker(new URL('./brain.js', import.meta.url), { type: 'module' }); W.onmessage = ({ data: d }) => { const w = wait.get(d.id); if (!w) return; wait.delete(d.id); d.err ? w[1](new Error(d.err)) : w[0](d.out); }; W.onerror = (e) => { for (const [, w] of wait) w[1](new Error(e.message || '분석 두뇌를 시작하지 못했습니다.')); wait.clear(); W = null; }; return W; }
const send = (job, board) => new Promise((ok, no) => { const id = ++n; wait.set(id, [ok, no]); up().postMessage({ id, job, board }, board?.px ? [board.px.buffer] : []); });
/** 미리 준비(처음에는 약 16MB를 받는다) */
export const warm = () => send(null);
export const think = async (job) => JSON.parse(await send(job));
/** 관절 추적이 도는 동안에는 메모리를 비워 둔다 */
export const rest = () => { W?.terminate(); W = null; for (const [, w] of wait) w[1](new Error('중지')); wait.clear(); };

/** 점수판 읽기: {names} 시작 → {t, px, w, h} 장면마다 → {end: 1} */
export const board = (q) => send(null, q);
