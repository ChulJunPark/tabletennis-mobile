// 영상에서 프레임을 차례로 꺼낸다. 1순위: WebCodecs(mediabunny, 빠르고 모든 프레임), 2순위: <video>를 한 칸씩 옮기며 읽기(느리지만 거의 모든 형식)
const wait = (el, ev, ms = 8000) => new Promise((ok, no) => { const t = setTimeout(() => { off(); no(new Error('영상을 읽는 데 시간이 너무 오래 걸립니다.')); }, ms); const f = () => { off(); ok(); }, e = () => { off(); no(new Error('영상을 열 수 없습니다.')); }; const off = () => { clearTimeout(t); el.removeEventListener(ev, f); el.removeEventListener('error', e); }; el.addEventListener(ev, f); el.addEventListener('error', e); });

// WebKit(아이폰의 모든 브라우저)은 VideoFrame의 '일부분만 그리기'를 무시하고 프레임 전체를 그 자리에 찌그러뜨려 그린다(크롬은 정상).
// 그래서 일부분이 필요하면 프레임 전체를 캔버스에 한 번 그려 두고, 그 캔버스에서 잘라 쓴다. 화면 밖으로 나간 부분도 브라우저마다 달라서 직접 잘라 낸다.
/** img(W×H)의 [sx, sy, sw, sh]를 ctx의 (0, 0, dw, dh)에 그린다. 영상 밖 부분은 그리지 않고 남긴다. */
export function crop(ctx, img, W, H, sx, sy, sw, sh, dw, dh) {
  const x0 = Math.max(0, sx), y0 = Math.max(0, sy), x1 = Math.min(W, sx + sw), y1 = Math.min(H, sy + sh); if (!(x1 - x0 >= 0.5 && y1 - y0 >= 0.5)) return;
  const kx = dw / sw, ky = dh / sh; ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0, (x0 - sx) * kx, (y0 - sy) * ky, (x1 - x0) * kx, (y1 - y0) * ky);
}
// 프레임 전체를 그려 두는 캔버스는 앱 전체에서 하나만 쓴다(아이폰은 캔버스 메모리 한도가 작다). 프레임이 바뀌면 다시 그린다.
let FULL = null, FX = null, HELD = null;
function fullOf(s, w, h) { if (!FULL) { FULL = document.createElement('canvas'); FX = FULL.getContext('2d', { alpha: false }); } if (FULL.width !== w || FULL.height !== h) { FULL.width = w; FULL.height = h; HELD = null; } if (HELD !== s) { s.draw(FX, 0, 0, w, h); HELD = s; } return FULL; }
const whole = (W, H, sx, sy, sw, sh) => Math.abs(sx) < 0.5 && Math.abs(sy) < 0.5 && Math.abs(sw - W) < 1 && Math.abs(sh - H) < 1;

export async function openSource(file, videoEl) {
  let why = '';
  try {
    if (!('VideoDecoder' in window)) throw new Error('이 브라우저는 빠른 해석(WebCodecs)을 지원하지 않음');
    const MB = await import('./vendor/mediabunny.min.mjs');
    const input = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS });
    const tr = await input.getPrimaryVideoTrack();
    if (!tr) throw new Error('영상 트랙 없음');
    if (!(await tr.canDecode())) throw new Error('코덱 해석 불가: ' + tr.codec);
    const sink = new MB.VideoSampleSink(tr), first = await sink.getSample(await tr.getFirstTimestamp());
    if (!first) throw new Error('첫 프레임을 읽지 못함');
    const w = first.displayWidth, h = first.displayHeight; first.close();
    const st = await tr.computePacketStats(120), dur = await tr.computeDuration();
    return { kind: 'codecs', codec: tr.codec, w, h, fps: st.averagePacketRate || 30, dur,
      async *frames(a, b, maxFps) {
        let next = -1e9; const gap = 1 / maxFps;
        for await (const s of sink.samples(a, b)) {
          if (s.timestamp < next - gap * 0.3) { s.close(); continue; } // 120·240프레임 영상은 초당 maxFps장만 쓴다
          next = Math.max(next + gap, s.timestamp + gap * 0.5);
          try { yield { t: s.timestamp, draw: (ctx, sx, sy, sw, sh, dw, dh) => {
            if (whole(w, h, sx, sy, sw, sh)) return s.draw(ctx, 0, 0, dw, dh);
            crop(ctx, fullOf(s, w, h), w, h, sx, sy, sw, sh, dw, dh);
          } }; } finally { if (HELD === s) HELD = null; s.close(); }
        }
      } };
  } catch (e) { why = String(e.message || e); }
  const v = videoEl;
  if (!(v.readyState >= 1)) await wait(v, 'loadedmetadata');
  return { kind: 'video', why, codec: '', w: v.videoWidth, h: v.videoHeight, fps: 30, dur: v.duration,
    async *frames(a, b, maxFps) {
      v.pause(); const d = 1 / Math.min(30, maxFps);
      for (let t = a; t < b; t += d) { const p = wait(v, 'seeked'); v.currentTime = t + d * 0.25; await p; yield { t, draw: (ctx, sx, sy, sw, sh, dw, dh) => whole(v.videoWidth, v.videoHeight, sx, sy, sw, sh) ? ctx.drawImage(v, 0, 0, dw, dh) : crop(ctx, v, v.videoWidth, v.videoHeight, sx, sy, sw, sh, dw, dh) }; }
    } };
}
