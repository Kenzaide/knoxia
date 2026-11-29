/**
 * Analytics report export. One report model, four formats: CSV, XLSX, DOCX and PDF.
 * Everything is generated in the browser (JSZip for the two Office formats, a small hand-written PDF writer),
 * so no data leaves the device.
 *
 * model = { title, generated: Date, stats: [[label, value, note]], weekly: [[label, count]], topics: [[name, pct]] }
 */
export const FORMATS = [
  { id: 'pdf', label: 'PDF report', ext: 'pdf', blurb: 'A designed, print-ready report with charts.', mime: 'application/pdf' },
  { id: 'docx', label: 'Word document', ext: 'docx', blurb: 'An editable report with formatted tables.', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  { id: 'xlsx', label: 'Excel workbook', ext: 'xlsx', blurb: 'Separate sheets for summary, activity and mastery.', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  { id: 'csv', label: 'CSV data', ext: 'csv', blurb: 'Plain data for spreadsheets and your own tools.', mime: 'text/csv;charset=utf-8' },
];

const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
const dateText = (d) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const clampPct = (v) => Math.max(0, Math.min(100, Number(v) || 0));
const bar = (pct, n = 20) => '\u2588'.repeat(Math.round(clampPct(pct) / 100 * n)) + '\u2591'.repeat(n - Math.round(clampPct(pct) / 100 * n));
export const fileName = (ext, d = new Date()) => `knoxia-analytics-${d.toISOString().slice(0, 10)}.${ext}`;

/* ---------------- CSV ---------------- */
export function toCSV(m) {
  const cell = (c) => `"${String(c ?? '').replace(/"/g, '""')}"`;
  const rows = [['KNOXIA analytics report'], ['Generated', dateText(m.generated)], [],
    ['SUMMARY'], ['Metric', 'Value', 'Note'], ...m.stats.map((s) => [s[0], s[1], s[2] || '']), [],
    ['WEEKLY ACTIVITY'], ['Day', 'Study sessions'], ...m.weekly, [],
    ['TOPIC MASTERY'], ['Topic', 'Mastery %'], ...m.topics];
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

/* ---------------- XLSX ---------------- */
const colName = (i) => String.fromCharCode(65 + i);
function sheet(rows, widths) {
  // rows: arrays of cells; a cell is a value or { v, s (style id), f (formula), n (number) }
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((c, ci) => {
    if (c === null || c === undefined || c === '') return '';
    const o = typeof c === 'object' ? c : { v: c }; const ref = colName(ci) + (ri + 1); const s = o.s ? ` s="${o.s}"` : '';
    if (o.f) return `<c r="${ref}"${s} t="str"><f>${esc(o.f)}</f><v>${esc(o.v)}</v></c>`;
    if (typeof o.v === 'number') return `<c r="${ref}"${s}><v>${o.v}</v></c>`;
    return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(o.v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData></worksheet>`;
}
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="18"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF2563EB"/><name val="Consolas"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEFF4FF"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/></cellXfs></styleSheet>`;
export async function toXLSX(m) {
  const { default: JSZip } = await import('jszip'); const z = new JSZip();
  const H = (...c) => c.map((v) => ({ v, s: 1 }));
  const summary = [[{ v: 'KNOXIA analytics report', s: 2 }], [{ v: 'Generated ' + dateText(m.generated), s: 3 }], [], H('Metric', 'Value', 'Note'), ...m.stats.map((s) => [{ v: s[0], s: 4 }, { v: s[1], s: 4 }, { v: s[2] || '', s: 4 }])];
  const weekly = [[{ v: 'Weekly activity', s: 2 }], [{ v: 'Study sessions in the last 7 days', s: 3 }], [], H('Day', 'Sessions', 'Activity'), ...m.weekly.map((w, i) => [{ v: w[0], s: 4 }, { v: Number(w[1]) || 0, s: 4 }, { v: '\u2588'.repeat(Math.min(20, Number(w[1]) || 0)), s: 5, f: `REPT("\u2588",MIN(20,B${i + 5}))` }])];
  const topics = [[{ v: 'Topic mastery', s: 2 }], [{ v: 'Share of flashcards mastered per topic', s: 3 }], [], H('Topic', 'Mastery %', 'Progress'), ...m.topics.map((t, i) => [{ v: t[0], s: 4 }, { v: clampPct(t[1]), s: 4 }, { v: bar(t[1]), s: 5, f: `REPT("\u2588",ROUND(B${i + 5}/5,0))&REPT("\u2591",20-ROUND(B${i + 5}/5,0))` }])];
  z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${[1, 2, 3].map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  z.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Summary" sheetId="1" r:id="rId1"/><sheet name="Weekly activity" sheetId="2" r:id="rId2"/><sheet name="Topic mastery" sheetId="3" r:id="rId3"/></sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${[1, 2, 3].map((i) => `<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml', STYLES);
  z.file('xl/worksheets/sheet1.xml', sheet(summary, [28, 18, 34])); z.file('xl/worksheets/sheet2.xml', sheet(weekly, [18, 12, 26])); z.file('xl/worksheets/sheet3.xml', sheet(topics, [34, 14, 26]));
  return z.generateAsync({ type: 'blob', mimeType: FORMATS[2].mime });
}

/* ---------------- DOCX ---------------- */
const run = (t, o = {}) => `<w:r><w:rPr>${o.b ? '<w:b/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}${o.font ? `<w:rFonts w:ascii="${o.font}" w:hAnsi="${o.font}"/>` : ''}<w:sz w:val="${(o.size || 11) * 2}"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
const para = (t, o = {}) => `<w:p><w:pPr><w:spacing w:before="${o.before || 0}" w:after="${o.after ?? 120}"/>${o.border ? '<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="2563EB"/></w:pBdr>' : ''}</w:pPr>${run(t, o)}</w:p>`;
const tcell = (t, w, o = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}<w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar></w:tcPr><w:p><w:pPr><w:spacing w:after="0"/></w:pPr>${run(t, o)}</w:p></w:tc>`;
function table(head, rows, widths, barCol) {
  const b = '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:right w:val="nil"/><w:bottom w:val="single" w:sz="4" w:color="E2E8F0"/><w:insideH w:val="single" w:sz="4" w:color="E2E8F0"/><w:insideV w:val="nil"/></w:tblBorders>';
  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, c) => a + c, 0)}" w:type="dxa"/>${b}</w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`
    + `<w:tr>${head.map((h, i) => tcell(h, widths[i], { fill: '2563EB', color: 'FFFFFF', b: true })).join('')}</w:tr>`
    + rows.map((r, ri) => `<w:tr>${r.map((c, i) => tcell(c, widths[i], i === barCol ? { color: '2563EB', font: 'Consolas', fill: ri % 2 ? 'F8FAFF' : undefined } : { fill: ri % 2 ? 'F8FAFF' : undefined })).join('')}</w:tr>`).join('') + '</w:tbl>';
}
export async function toDOCX(m) {
  const { default: JSZip } = await import('jszip'); const z = new JSZip();
  const body = [
    para('KNOXIA', { b: true, size: 11, color: '2563EB', after: 0 }),
    para('Analytics report', { b: true, size: 26, color: '1E3A8A', after: 40 }),
    para('Generated ' + dateText(m.generated), { size: 10, color: '64748B', after: 240, border: true }),
    para('Summary', { b: true, size: 14, color: '1E3A8A', before: 120 }),
    table(['Metric', 'Value', 'Note'], m.stats.map((s) => [s[0], String(s[1]), s[2] || '']), [3000, 2000, 4360]),
    para('Weekly activity', { b: true, size: 14, color: '1E3A8A', before: 320 }),
    table(['Day', 'Sessions', 'Activity'], m.weekly.map((w) => [w[0], String(w[1]), '\u2588'.repeat(Math.min(20, Number(w[1]) || 0))]), [2400, 1600, 5360], 2),
    para('Topic mastery', { b: true, size: 14, color: '1E3A8A', before: 320 }),
    m.topics.length ? table(['Topic', 'Mastery', 'Progress'], m.topics.map((t) => [t[0], clampPct(t[1]) + '%', bar(t[1])]), [3800, 1400, 4160], 2) : para('No mastery data yet. Create and study flashcards to track mastery by topic.', { color: '64748B' }),
  ].join('');
  z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  z.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1273" w:bottom="1134" w:left="1273" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return z.generateAsync({ type: 'blob', mimeType: FORMATS[1].mime });
}

/* ---------------- PDF ---------------- */
const pdfText = (s) => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&');
const hex = (h) => [0, 2, 4].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
export function toPDF(m) {
  const W = 595, H = 842, out = [];
  const rect = (x, y, w, h, c) => out.push(`${hex(c)} rg ${x} ${H - y - h} ${w} ${h} re f`);
  const text = (x, y, t, size, c = '1E293B', bold = false) => out.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${hex(c)} rg ${x} ${H - y} Td (${pdfText(t)}) Tj ET`);
  rect(0, 0, W, 110, '1E3A8A'); rect(0, 104, W, 6, '2563EB');
  text(40, 46, 'KNOXIA', 11, 'BFD3FF', true); text(40, 76, 'Analytics report', 26, 'FFFFFF', true); text(40, 96, 'Generated ' + dateText(m.generated), 10, 'DCE7FF');
  // stat cards
  const cw = (W - 80 - 12 * 3) / 4;
  m.stats.slice(0, 4).forEach((s, i) => { const x = 40 + i * (cw + 12); rect(x, 135, cw, 74, 'EFF4FF'); rect(x, 135, 4, 74, '2563EB'); text(x + 14, 156, s[0], 9, '64748B', true); text(x + 14, 183, String(s[1]), 18, '1E3A8A', true); text(x + 14, 200, s[2] || '', 8, '64748B'); });
  // weekly chart
  text(40, 250, 'Study activity - last 7 days', 13, '1E3A8A', true);
  const max = Math.max(1, ...m.weekly.map((w) => Number(w[1]) || 0)), base = 400, ch = 110, bw = 40, gap = (W - 80 - bw * 7) / 6;
  rect(40, base, W - 80, 1, 'CBD5E1');
  m.weekly.forEach((w, i) => { const v = Number(w[1]) || 0, h = v ? Math.max(4, v / max * ch) : 0, x = 40 + i * (bw + gap); rect(x, base - ch, bw, ch, 'F1F5FB'); if (h) rect(x, base - h, bw, h, '2563EB'); text(x + bw / 2 - 4, base + 16, w[0], 9, '64748B'); if (v) text(x + bw / 2 - 3, base - h - 5, String(v), 9, '1E3A8A', true); });
  // mastery
  text(40, 455, 'Topic mastery', 13, '1E3A8A', true);
  const shown = m.topics.slice(0, 14);
  if (!shown.length) text(40, 480, 'No mastery data yet. Create and study flashcards to track mastery by topic.', 10, '64748B');
  shown.forEach((t, i) => { const y = 478 + i * 24, p = clampPct(t[1]); text(40, y + 9, String(t[0]).slice(0, 34), 10); rect(250, y, 250, 10, 'E8EEF9'); if (p) rect(250, y, 250 * p / 100, 10, p >= 70 ? '16A34A' : p >= 40 ? '2563EB' : 'F59E0B'); text(510, y + 9, p + '%', 10, '1E3A8A', true); });
  if (m.topics.length > shown.length) text(40, 478 + shown.length * 24 + 8, `+ ${m.topics.length - shown.length} more topics (see the Excel or CSV export)`, 9, '64748B');
  rect(40, 800, W - 80, 1, 'E2E8F0'); text(40, 818, 'KNOXIA - your study data stays on your device', 8, '94A3B8');
  const stream = out.join('\n');
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let pdf = '%PDF-1.4\n'; const offs = [];
  objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export async function buildExport(id, model) {
  if (id === 'csv') return new Blob([toCSV(model)], { type: FORMATS[3].mime });
  if (id === 'xlsx') return toXLSX(model);
  if (id === 'docx') return toDOCX(model);
  return toPDF(model);
}
