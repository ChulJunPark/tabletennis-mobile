// PC 보고서와 같은 내용(제목·표·막대·짚어 주는 말)을 휴대폰 화면에 그린다. 내용은 PC와 같은 파이썬 모듈(report_tt.py)이 만든다.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const br = (s) => esc(s).replace(/\n/g, '<br>');
export const secName = (t) => String(t).replace(/^\d+\.\s*/, '');
function bars(d) {
  return `<div class="bars">${(d.items || []).map((i) => { const m = i.max || 100, v = i.value == null ? 0 : Math.max(0, Math.min(1, i.value / m)); return `<div><span>${esc(i.label)}</span><i style="--v:${(v * 100).toFixed(1)}%">${i.goal != null ? `<u style="left:${Math.min(100, i.goal / m * 100).toFixed(1)}%"></u>` : ''}</i><b>${esc(i.text ?? (i.value == null ? '–' : i.value))}</b></div>`; }).join('')}</div>`;
}
function table(d) {
  const al = d.align || [], ko = (v) => v === 'ok' ? '정상' : v ?? '–', cell = (t, v, i) => `<${t}${al[i] === 'r' ? '' : ' class="l"'}>${br(ko(v))}</${t}>`, wide = (d.head || []).length > 4 || (d.rows || []).some((r) => r.join('').length > 60 && r.length > 3);
  return `<div class="scroll"><table class="dt${wide ? ' wd' : ''}"><thead><tr>${(d.head || []).map((v, i) => cell('th', v, i)).join('')}</tr></thead><tbody>${(d.rows || []).map((r) => `<tr>${r.map((v, i) => cell('td', v, i)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function block([k, d]) {
  if (k === 'kv') return `<dl class="kv">${d.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${br(b)}</dd></div>`).join('')}</dl>`;
  if (k === 'p') return `<p>${br(d)}</p>`; if (k === 'note') return `<p class="hint">${br(d)}</p>`; if (k === 'bars') return bars(d); if (k === 'table') return table(d);
  if (k === 'list') return `<ul class="say">${d.map((x) => `<li>${br(x)}</li>`).join('')}</ul>`;
  if (k === 'callouts') return d.map(([t, h, x]) => `<div class="co ${esc(t)}"><b>${br(h)}</b><p>${br(x)}</p></div>`).join('');
  if (k === 'h' || k === 'h3') return `<h3>${esc(d)}</h3>`; return '';
}
/** doc → [[이름, html]] */
export const docSections = (doc) => (doc?.sections || []).map((s) => [secName(s.title), s.blocks.map(block).join('')]).filter(([, h]) => h);
