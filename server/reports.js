import PDFDocument from 'pdfkit';
export { gameReport, reportCsv } from './report-data.js';

export function streamPdf(report, response) {
  const doc = new PDFDocument({ margin: 48, size: 'A4', info: { Title: report.title } });
  doc.pipe(response);
  doc.fontSize(20).text(report.title);
  doc.fontSize(10).text('Room ' + report.pin + ' · ' + report.phase).moveDown();
  doc.fontSize(15).text('Players').moveDown(0.3);
  for (const p of report.players)
    doc.fontSize(11).text(p.name + ' · ' + p.score + ' points · ' + p.correct + ' correct · ' + p.visibility + ' tab switches');
  doc.moveDown().fontSize(15).text('Question accuracy').moveDown(0.3);
  for (const q of report.questions)
    doc.fontSize(11).text(q.number + '. ' + q.prompt).fontSize(10)
      .text(q.accuracy === null ? 'Not completed' : q.correct + '/' + q.total + ' correct (' + q.accuracy + '%)').moveDown(0.5);
  doc.end();
}
