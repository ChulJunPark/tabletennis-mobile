// 말하기 준비: 자막 글을 음성이 정확히 읽을 수 있는 글로 바꾸고(숫자·단위·기호), 끊어 읽을 단위와 쉬는 길이를 정한다.
// 화면(talk.js)과 음성 작업자(voice.js)가 함께 쓴다. 자막에는 원래 글을 그대로 보여 주고, 음성에만 바꾼 글을 쓴다.
const D = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'], U = ['', '십', '백', '천'], B = ['', '만', '억'];
/** 한자어 수: 142 → 백사십이 */
export function sino(n) {
  n = Math.floor(Math.abs(+n)); if (!n) return '영'; let o = '';
  for (let b = 0; n > 0; b++, n = Math.floor(n / 10000)) { const g = n % 10000; if (!g) continue; let s = ''; for (let i = 3; i >= 0; i--) { const d = Math.floor(g / 10 ** i) % 10; if (d) s += (d === 1 && i ? '' : D[d]) + U[i]; } o = (b === 1 && g === 1 ? '' : s) + B[b] + o; }
  return o;
}
const N1 = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'], N10 = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
/** 세는 말 앞의 고유어 수: 7 → 일곱, 20 → 스무, 21 → 스물한 (100 이상은 한자어) */
export const native = (n) => { n = +n; return n < 1 || n > 99 || n % 1 ? sino(n) : n === 20 ? '스무' : N10[Math.floor(n / 10)] + N1[n % 10]; };
/** 소수: 0.10 → 영 점 일, 3.0 → 삼 점 영 */
const real = (s) => { const [a, b] = String(s).split('.'); if (b == null) return sino(a); const f = b.replace(/0+$/, '') || '0'; return sino(a) + ' 점 ' + [...f].map((c) => D[+c]).join(''); };
const NAT = '개(?!월)|명|살|곳|가지|마디|걸음|발|장|군데|차례|박자|시간|배|바퀴|사람|판', SINO1 = '점|구째|구|도|초|분|년|일|부|위|등|회|호|급', SINO2 = '퍼센트|킬로미터|킬로|센티미터|센티|밀리미터|미터|단계|세트|게임|개월|프레임';
const MONTH = { 6: '유', 10: '시' }, SP = ' ';
/** 음성이 읽을 글. lang이 ko가 아니면 기호만 정리한다 */
export function speakable(t, lang = 'ko') {
  t = String(t || '').replace(/[“”"‘’`]/g, '').replace(/\s*[→←]\s*/g, ', ').replace(/\s*\(\s*/g, ', ').replace(/\s*\)/g, '').replace(/\s*:\s+/g, ', ').replace(/[\[\]|#_]/g, ' ');
  if (lang !== 'ko') return t.replace(/·/g, ', ').replace(/\s+/g, ' ').replace(/,\s*([.!?,])/g, '$1').trim();
  t = t.replace(/([가-힣])·(?=[가-힣\d])/g, '$1 ').replace(/·/g, ', ').replace(/([가-힣])-(?=[가-힣])/g, '$1 ') // 서브·3구 → 서브 3구, 포-백 → 포 백
    .replace(/(\d+(?:\.\d+)?)\s?km\/h/gi, '시속 $1킬로미터').replace(/(\d+(?:\.\d+)?)\s?m\/s/gi, '초속 $1미터').replace(/(\d)\s?cm\b/gi, '$1센티미터').replace(/(\d)\s?mm\b/gi, '$1밀리미터').replace(/(\d)\s?km\b/gi, '$1킬로미터').replace(/(\d)\s?m\b/g, '$1미터').replace(/(\d)\s?%/g, '$1퍼센트').replace(/(\d)\s?°/g, '$1도')
    .replace(/(\d)\s?[~∼〜]\s?(?=\d)/g, '$1에서 ').replace(/(^|[\s,(])[-−](?=\d)/g, '$1마이너스 ')
    .replace(/(\d+)\s?:\s?(?=\d)/g, '$1 대 ').replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d+)월/g, (_, a) => (MONTH[+a] || sino(a)) + '월')
    .replace(/(?<![\d.])(\d+)\s?번째/g, (_, a) => (+a === 1 ? '첫' : native(a)) + ' 번째').replace(/(?<![\d.])(\d+)번(?=\s?(?:랠리|스윙|선수|게임|세트|코스|장면|공|타구|서브))/g, (_, a) => sino(a) + ' 번').replace(/(?<![\d.])(\d+)\s?번(?![가-힣]*호)/g, (_, a) => native(a) + ' 번')
    .replace(new RegExp(`(?<![\\d.])(\\d+)\\s?(${NAT})`, 'g'), (m, a, u) => (u === '배' || u === '시간' || u === '판') && +a > 10 ? sino(a) + SP + u : native(a) + ' ' + u)
    .replace(new RegExp(`(\\d+(?:\\.\\d+)?)(?:(${SINO1})|\\s?(${SINO2}))`, 'g'), (_, a, u, v) => real(a) + (a.includes('.') ? ' ' : SP) + (u || v))
    .replace(/(\d+(?:\.\d+)?)\s?배/g, (_, a) => real(a) + ' 배')
    .replace(/\d+(?:\.\d+)?/g, (a) => real(a));
  return t.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/,+\s*([.!?])/g, '$1').replace(/,(\s*,)+/g, ',').replace(/^[,\s]+/, '').trim();
}
/** 말하기와 자막의 단위. 짧은 문장은 묶고 긴 문장은 쉼표에서 나눈다. '배울 점.' 같은 머리말은 뒤 문장과 붙인다 */
export function chunks(t, max = 64) {
  const o = []; let c = ''; const flush = () => { if (c) o.push(c); c = ''; }, put = (s) => { if (c && (c + ' ' + s).length > max) flush(); c = c ? c + ' ' + s : s; };
  const S = String(t || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).filter(Boolean);
  S.forEach((s, i) => { if (c && s.length <= 9 && i < S.length - 1 && !/[요다죠까][.!?]$/.test(s)) flush(); if (s.length <= max + 16) put(s); else for (const q of s.split(/(?<=,)\s+/)) put(q); });
  flush(); return o;
}
/** 한 단위를 말한 뒤 쉬는 시간(초). 음성 조각의 앞뒤 빈 소리는 잘라 냈으므로 여기서 정한 만큼만 쉰다 */
export const pauseAfter = (c) => /[.!?…]["')]*$/.test(c) ? 0.34 : /,$/.test(c) ? 0.16 : 0.26;
/** 읽는 데 걸릴 시간 어림(초): 음성을 만들기 전에 길이를 맞출 때 쓴다 */
export const spoken = (t) => chunks(t).reduce((a, c) => a + speakable(c).replace(/[\s,.!?]/g, '').length / 7.6 + (c.match(/[,.!?]/g) || []).length * 0.12 + 0.1 + pauseAfter(c), 0); // 속도 1.05 기준으로 재 본 값(한 글자 약 0.13초)
/** 음성 조각의 앞뒤 빈 소리를 잘라 낸다(모델이 앞에 약 0.5초, 뒤에 약 0.7초를 붙인다). 끝은 부드럽게 줄인다 */
export function trim(w, sr, lead = 0.02, tail = 0.07) {
  const h = Math.round(sr * 0.01), n = Math.floor(w.length / h); if (n < 4) return w; let pk = 0; const e = new Float32Array(n);
  for (let k = 0; k < n; k++) { let s = 0; for (let i = k * h, j = i + h; i < j; i++) s += w[i] * w[i]; e[k] = Math.sqrt(s / h); if (e[k] > pk) pk = e[k]; }
  const thr = Math.max(0.006, pk * 0.04); let a = 0, b = n - 1; while (a < n && e[a] < thr) a++; while (b > a && e[b] < thr) b--; if (a >= b) return w;
  const i0 = Math.max(0, a * h - Math.round(lead * sr)), i1 = Math.min(w.length, (b + 1) * h + Math.round(tail * sr)), o = w.slice(i0, i1), f = Math.min(o.length >> 1, Math.round(0.03 * sr)), g = Math.min(o.length >> 1, Math.round(0.004 * sr));
  for (let i = 0; i < g; i++) o[i] *= i / g; for (let i = 0; i < f; i++) o[o.length - 1 - i] *= i / f; return o;
}
