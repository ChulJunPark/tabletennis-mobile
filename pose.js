// 관절 찾기(MediaPipe Pose Landmarker lite). GPU와 CPU를 같은 화면으로 한 번 견줘 보고, 결과가 맞으면서 빠른 쪽을 쓴다.
// (아이폰 사파리에서 GPU 결과가 틀리게 나온 사례가 보고돼 있어, 빠르다는 이유만으로 GPU를 쓰지 않는다)
let PL = null, kind = '';
const C = document.createElement('canvas'), X = C.getContext('2d');
async function make(delegate) {
  const M = await import('./vendor/mp/vision_bundle.mjs'), at = (p) => new URL(p, import.meta.url).href;
  return M.PoseLandmarker.createFromOptions({ wasmLoaderPath: at('./vendor/mp/vision_wasm_internal.js'), wasmBinaryPath: at('./vendor/mp/vision_wasm_internal.wasm') },
    { baseOptions: { modelAssetPath: at('./models/pose_landmarker_lite.task'), delegate }, runningMode: 'IMAGE', numPoses: 2, minPoseDetectionConfidence: 0.4, minPosePresenceConfidence: 0.4, canvas: delegate === 'GPU' ? document.createElement('canvas') : undefined });
}
function crop(frame, box, S, max = 512) { // box: 작업 좌표, S: 원본/작업 비율
  const k = Math.min(1.6, max / Math.max(box.w, box.h)), w = Math.max(16, Math.round(box.w * k)), h = Math.max(16, Math.round(box.h * k));
  C.width = w; C.height = h; frame.draw(X, box.x * S, box.y * S, box.w * S, box.h * S, w, h);
}
function detect(pl, box) { const r = pl.detect(C); const out = (r.landmarks || []).map((k) => k.map((p) => [box.x + p.x * box.w, box.y + p.y * box.h, p.visibility ?? 1])); r.close?.(); return out; }
export const poseKind = () => kind;
export async function initPose(frame, box, S, force) {
  if (PL) return kind;
  crop(frame, box, S);
  const run = async (d) => { try { const pl = await make(d); detect(pl, box); const t = performance.now(); let r; for (let i = 0; i < 3; i++) r = detect(pl, box); return { pl, r, ms: (performance.now() - t) / 3 }; } catch (e) { console.warn('pose', d, e); return null; } };
  const cpu = await run('CPU'); if (force === 'CPU' && cpu) { PL = cpu.pl; return (kind = 'CPU'); }
  const gpu = await run('GPU');
  let ok = !!gpu;
  if (gpu && cpu) { // 두 결과의 관절 위치 차이가 화면 크기의 4% 안이어야 GPU를 믿는다
    ok = cpu.r.length === gpu.r.length;
    if (ok && cpu.r.length) { const d = cpu.r[0].map((p, i) => [p, gpu.r[0][i]]).filter(([p]) => p[2] > 0.6).map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1]) / Math.max(box.w, box.h)); ok = d.reduce((a, b) => a + b, 0) / Math.max(1, d.length) < 0.04; }
    if (ok && gpu.ms > cpu.ms) ok = false;
  }
  const use = ok ? gpu : cpu; if (!use) throw new Error('자세 인식을 시작하지 못했습니다.');
  (ok ? cpu : gpu)?.pl.close(); PL = use.pl; kind = ok ? 'GPU' : 'CPU'; return kind;
}
export function findPeople(frame, box, S) { crop(frame, box, S); return detect(PL, box); }
