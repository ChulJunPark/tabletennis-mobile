// 영상에서 프레임을 차례로 꺼낸다. 1순위: WebCodecs(mediabunny, 빠르고 모든 프레임), 2순위: <video>를 한 칸씩 옮기며 읽기(느리지만 거의 모든 형식)
const wait = (el, ev, ms = 8000) => new Promise((ok, no) => { const t = setTimeout(() => { off(); no(new Error('영상을 읽는 데 시간이 너무 오래 걸립니다.')); }, ms); const f = () => { off(); ok(); }, e = () => { off(); no(new Error('영상을 열 수 없습니다.')); }; const off = () => { clearTimeout(t); el.removeEventListener(ev, f); el.removeEventListener('error', e); }; el.addEventListener(ev, f); el.addEventListener('error', e); });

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
          try { yield { t: s.timestamp, draw: (ctx, sx, sy, sw, sh, dw, dh) => s.draw(ctx, sx, sy, sw, sh, 0, 0, dw, dh) }; } finally { s.close(); }
        }
      } };
  } catch (e) { why = String(e.message || e); }
  const v = videoEl;
  if (!(v.readyState >= 1)) await wait(v, 'loadedmetadata');
  return { kind: 'video', why, codec: '', w: v.videoWidth, h: v.videoHeight, fps: 30, dur: v.duration,
    async *frames(a, b, maxFps) {
      v.pause(); const d = 1 / Math.min(30, maxFps);
      for (let t = a; t < b; t += d) { const p = wait(v, 'seeked'); v.currentTime = t + d * 0.25; await p; yield { t, draw: (ctx, sx, sy, sw, sh, dw, dh) => ctx.drawImage(v, sx, sy, sw, sh, 0, 0, dw, dh) }; }
    } };
}
