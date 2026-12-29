// 연습 중 음성 코치의 계산부(화면·소리 없음). 관절이 한 장씩 들어오면 스윙을 찾고, 무릎 굽힘과 몸통 회전만 판정하고, 지금 할 말을 고른다.
// 무릎 기준은 PC 레슨 분석(ttanalyzer/lesson_coach.py)과 같다: 백스윙과 임팩트 모두 165도 이상이면 고칠 점, 백스윙 158도 이하면 잘한 점.
// 몸통 회전은 이 모델의 어깨선 방향(입체 좌표)으로 재므로 PC의 회전 수치와 크기가 다르다. 기준도 따로 둔다.
const TORSO = 0.51; // 몸통 길이(m): 키 170cm의 0.30
const med = (a) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
const ang = (a, b, c) => { const u = [0, 1, 2].map((i) => a[i] - b[i]), v = [0, 1, 2].map((i) => c[i] - b[i]), d = Math.hypot(...u) * Math.hypot(...v); return d ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / d))) * 180 / Math.PI : NaN; };
export const LEVELS = { knee: { base: { good: 158, bad: 165 }, low: { good: 148, bad: 155 } }, trunk: { good: 40, bad: 25 } };
export const VIS = 0.6; // 몸통 관절이 '보인다'고 믿는 값
const LEG = [0.8, 0.5]; // 다리는 한쪽이 0.8, 다른 쪽이 0.5 이상이면 보이는 것으로 본다(옆에서 찍으면 먼 쪽 다리 값이 낮아진다)

/** 한 장의 관절(정규화 좌표 p, 입체 좌표 w)에서 쓸 값만 뽑는다. asp = 화면 가로/세로 */
export function pick(p, w, t, asp) {
  const X = (i) => [p[i].x * asp, p[i].y], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], sh = mid(X(11), X(12)), hp = mid(X(23), X(24)), W = (i) => [w[i].x, w[i].y, w[i].z], vis = (...a) => Math.min(...a.map((i) => p[i].visibility ?? 0));
  const inside = (i) => p[i].x > -0.01 && p[i].x < 1.01 && p[i].y > -0.01 && p[i].y < 1.01;
  const lv = [vis(25, 27), vis(26, 28)], ok = Math.max(...lv) >= LEG[0] && Math.min(...lv) >= LEG[1] && [25, 26, 27, 28].every(inside), leg = (h, k, a) => ok ? ang(W(h), W(k), W(a)) : NaN, L = leg(23, 25, 27), R = leg(24, 26, 28), s = [W(11), W(12)];
  return { t, sh, hp, torso: Math.hypot(sh[0] - hp[0], sh[1] - hp[1]), wr: [X(15), X(16)], wv: [vis(15), vis(16)], ww: [W(15), W(16)], s, body: vis(11, 12, 23, 24) >= VIS && [11, 12, 23, 24].every(inside), legs: Number.isFinite(L) && Number.isFinite(R),
    knee: Number.isFinite(L) && Number.isFinite(R) ? Math.min(L, R) : NaN, yaw: Math.atan2(s[1][2] - s[0][2], s[1][0] - s[0][0]) * 180 / Math.PI };
}
/** 스윙 찾기. hand: 'R' | 'L'. push()는 스윙이 끝난 직후 한 번 스윙을 돌려준다 */
export class Swings {
  constructor({ hand = 'R', min = 4 } = {}) { this.h = hand === 'L' ? 0 : 1; this.min = min; this.F = []; this.last = -9; this.mute = -9; this.top = null; this.see = 0; }
  push(f) {
    const F = this.F, q = F[F.length - 1]; if (q && f.t <= q.t) return null;
    this.see += ((f.legs ? 1 : 0) - this.see) * Math.min(1, q ? (f.t - q.t) / 4 : 0.1); // 요즘 4초쯤 동안 다리가 보인 비율. 가려진 다리를 가끔 '보인다'고 하는 일을 거른다
    if (q && f.t - q.t > 0.4) { F.length = 0; this.top = null; }
    f.raw = 0; const pv = F[F.length - 1];
    if (pv) {
      const size = med(F.slice(-25).map((x) => x.torso)), dt = Math.max(0.012, f.t - pv.t), jump = Math.hypot(f.hp[0] - pv.hp[0], f.hp[1] - pv.hp[1]) / size;
      if (jump > 0.5 || f.torso > 1.45 * size || f.torso < 0.55 * size) { this.mute = f.t + 0.5; this.top = null; if (jump > 0.5) F.length = 0; } // 다른 사람으로 옮겨 갔거나 화면이 바뀐 것
      const a = f.wr[this.h], b = pv.wr[this.h]; f.raw = Math.hypot(a[0] - f.hp[0] - b[0] + pv.hp[0], a[1] - f.hp[1] - b[1] + pv.hp[1]) / size * TORSO / dt;
    }
    F.push(f); while (F.length && f.t - F[0].t > 1.8) F.shift();
    const n = F.length; if (n < 3) return null; const m = F[n - 2]; m.v = f.t - F[n - 3].t < 0.085 ? med([F[n - 3].raw, m.raw, f.raw]) : Math.min(m.raw, 1.4 * Math.max(F[n - 3].raw, f.raw)); f.v = f.raw; // 한 장만 튄 값은 버린다. 초당 장수가 적으면 진짜 스윙도 한두 장이라 조금 봐준다
    if (f.t < this.mute) { this.top = null; return null; }
    if (m.v >= this.min && m.v < 18 && (!this.top || m.v > this.top.v) && m.t - this.last > 0.5) this.top = m;
    const p = this.top; if (!p || !(m.v < 0.6 * p.v || f.t - p.t > 0.12)) return null;
    this.top = null; this.last = p.t; return this.read(p, f.t);
  }
  read(p, now) {
    const F = this.F, i = F.indexOf(p); if (i < 0) return null; let a = i; while (a > 0 && p.t - F[a - 1].t < 0.8 && ((F[a - 1].v ?? 0) <= F[a].v || F[a].v > 0.35 * p.v)) a--;
    const near = (k) => med(F.slice(Math.max(0, k - 2), k + 3).map((x) => x.knee)), legs = F.slice(a, i + 1), kb = near(a), ki = near(i);
    const Y = []; for (const x of F) if (x.t >= p.t - 0.7) { let y = x.yaw; if (Y.length) { const l = Y[Y.length - 1]; y += 360 * Math.round((l - y) / 360); } Y.push(y); } const S = Y.map((_, k) => med(Y.slice(Math.max(0, k - 1), k + 2)));
    // 포핸드·백핸드: 앞으로 치는 동안 어깨선이 라켓 반대쪽으로 돌고 손이 몸을 가로질러 들어오면 포핸드
    const b = F[a], e = F[F.length - 1], k = this.h, un = (v) => v - 360 * Math.round(v / 360), turn = un(e.yaw - b.yaw) * (k ? 1 : -1), ax = b.s[0].map((_, d) => b.s[k][d] - b.s[1 - k][d]), al = Math.hypot(...ax) || 1, move = b.ww[k].reduce((q, v, d) => q + (e.ww[k][d] - v) * ax[d], 0) / al, sc = turn / 40 - move / 0.35, side = sc > 0.5 ? 'FH' : sc < -0.5 ? 'BH' : null; this.dbg = [turn, move, sc];
    return { t: p.t, at: now, speed: p.v, back: b.t, side, knee: this.see >= 0.45 && legs.filter((x) => x.legs).length >= 0.7 * legs.length && Number.isFinite(kb) && Number.isFinite(ki) ? { back: kb, imp: ki } : null, trunk: S.length > 5 ? Math.max(...S) - Math.min(...S) : null };
  }
}
/** 스윙 하나의 판정: 항목마다 'good' | 'bad' | 'mid' | null(판단하지 않음) */
export function judge(s, { level = 'base' } = {}) {
  const K = LEVELS.knee[level] || LEVELS.knee.base, T = LEVELS.trunk, o = { knee: null, trunk: null };
  if (s.knee) o.knee = s.knee.back >= K.bad && s.knee.imp >= K.bad ? 'bad' : s.knee.back <= K.good ? 'good' : 'mid';
  if (s.trunk != null && s.side === 'FH') o.trunk = s.trunk < T.bad ? 'bad' : s.trunk >= T.good ? 'good' : 'mid'; // 백핸드는 몸통을 크게 돌리지 않으므로 판단하지 않는다
  return o;
}
/** 할 말 고르기. 한 번에 한 가지만. items: ['knee','trunk'], how: 'each'(스윙마다) | 'fix'(벗어날 때만) | 'ten'(열 번마다) */
export class Cues {
  constructor({ items = ['knee'], how = 'fix' } = {}) { this.items = items; this.how = how; this.said = -99; this.run = {}; this.var = {}; this.ten = []; this.focus = items[0]; this.owe = null; }
  /** busy = 아직 말하는 중. 기록만 하고 말은 고르지 않는다 */
  swing(j, now, busy = false) {
    const seen = this.items.filter((k) => j[k]); if (!seen.length) return null;
    for (const k of seen) { const r = this.run[k] ||= []; r.push(j[k]); if (r.length > 5) r.shift(); }
    const rate = (k) => (this.run[k] || []).filter((x) => x === 'bad').length; if (rate(this.focus) === 0) this.focus = this.items.slice().sort((a, b) => rate(b) - rate(a))[0];
    const bad = j[this.focus] === 'bad' ? this.focus : seen.find((k) => j[k] === 'bad') || null, ok = !bad && seen.some((k) => j[k] === 'good');
    if (this.how === 'ten') { this.ten.push(bad || (ok ? 'ok' : 'mid')); if (this.ten.length < 10 || busy) return null; this.ten = this.ten.slice(0, 10); const g = this.ten.filter((x) => x === 'ok').length, c = {}; for (const x of this.ten) if (this.items.includes(x)) c[x] = (c[x] || 0) + 1; const w = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; this.ten = []; this.said = now; return ['n' + g, ...(w && w[1] >= 3 ? [w[0] + '_1'] : [])]; }
    const gap = now - this.said, need = this.how === 'each' ? 1.1 : 2.6;
    if (bad) { this.owe = bad; if (busy || gap < need) return null; this.said = now; const n = this.var[bad] = (this.var[bad] || 0) + 1; return [n % 4 === 0 ? bad + '_tip' : `${bad}_${(n - 1) % 4 + 1}`]; }
    if (ok && !busy && (this.how === 'each' || this.owe) && gap >= 1.1) { const was = this.owe; this.owe = null; this.said = now; if (was) this.var[was] = 0; return [was ? 'fixed' : ['good_1', 'good_2'][this.g = (this.g || 0) ^ 1]]; }
    return null;
  }
}
/** 말할 문장. 순서대로 cue/*.mp3 안에 5초 간격으로 들어 있으므로, 문장이나 순서를 바꾸면 음성 파일도 다시 만들어야 한다 */
export const LINES = {
  ready: '준비됐어요. 스윙을 시작하세요.', knee_1: '무릎을 더 굽혀요.', knee_2: '조금 더 낮춰요.', knee_3: '무릎을 낮춰 봐요.', knee_tip: '준비 자세부터 낮추고 시작해 보세요.',
  trunk_1: '허리를 더 돌려요.', trunk_2: '몸통도 같이 돌려요.', trunk_3: '팔보다 허리 먼저요.', trunk_tip: '골반을 먼저 돌리고 팔은 나중에 나가 보세요.',
  good_1: '좋아요.', good_2: '네, 좋습니다.', fixed: '좋아요, 그대로예요.', nolegs: '무릎과 발이 안 보여요. 휴대폰 위치를 옮겨 주세요.', nobody: '화면에 사람이 안 보여요.', end: '수고하셨어요. 결과는 화면에서 확인하세요.',
  ...Object.fromEntries(['한 번도 안', '한 번', '두 번', '세 번', '네 번', '다섯 번', '여섯 번', '일곱 번', '여덟 번', '아홉 번', '열 번 모두'].map((n, i) => ['n' + i, i ? i === 10 ? '열 번 모두 좋았어요.' : `열 번 중 ${n} 좋았어요.` : '열 번 스윙했어요. 하나씩 고쳐 봐요.'])),
};
