// A small, dependency-free text PDF for classroom reports.
function ascii(value) {
  return String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^\x20-\x7e]/g,'?').replace(/([\\()])/g,'\\$1');
}
function wrap(text, width = 86) {
  const words = String(text).replace(/\s+/g,' ').split(' '), lines = [];
  let line = '';
  for (const word of words) {
    if (line && line.length + word.length + 1 > width) { lines.push(line); line = ''; }
    if (word.length > width) {
      if (line) { lines.push(line); line = ''; }
      for (let i = 0; i < word.length; i += width) lines.push(word.slice(i,i+width));
    } else line += (line ? ' ' : '') + word;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}
export function reportPdf(report) {
  const lines = [report.title, 'Room ' + report.pin + ' - ' + report.phase, '', 'Players',
    ...report.players.map(p => p.name + ' - ' + p.score + ' points, ' + p.correct + ' correct, ' + p.visibility + ' tab switches'),
    '', 'Question accuracy',
    ...report.questions.flatMap(q => [q.number + '. ' + q.prompt,
      q.accuracy === null ? 'Not completed' : q.correct + '/' + q.total + ' correct (' + q.accuracy + '%)', ''])
  ].flatMap(line => wrap(line));
  const pages = [];
  for (let i = 0; i < lines.length; i += 48) pages.push(lines.slice(i,i+48));
  const objects = ['', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const pageIds = [];
  for (const page of pages) {
    const pageId = objects.length + 1, streamId = pageId + 1;
    pageIds.push(pageId);
    const stream = 'BT /F1 11 Tf 48 790 Td 15 TL\n' + page.map((line,i) =>
      (i ? 'T* ' : '') + '(' + ascii(line) + ') Tj').join('\n') + '\nET';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + streamId + ' 0 R >>');
    objects.push('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream');
  }
  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pageIds.map(id => id + ' 0 R').join(' ') + '] >>';
  let pdf = '%PDF-1.4\n', offsets = [0];
  objects.forEach((object,i) => { offsets.push(pdf.length); pdf += (i+1) + ' 0 obj\n' + object + '\nendobj\n'; });
  const xref = pdf.length;
  pdf += 'xref\n0 ' + offsets.length + '\n0000000000 65535 f \n';
  for (const offset of offsets.slice(1)) pdf += String(offset).padStart(10,'0') + ' 00000 n \n';
  return pdf + 'trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
}
