import PDFDocument from 'pdfkit';

export function gameReport(game) {
  return {
    title: game.title, pin: game.pin, phase: game.phase,
    players: [...game.players].sort((a, b) => b.score - a.score).map(p => ({
      name: p.name, team: p.team, score: p.score, visibility: p.visibilityCount,
      correct: p.answers.filter(a => a.correct).length, answered: p.answers.filter(a => a.option !== null).length,
      redemption: p.redemption?.points ?? 0
    })),
    questions: game.questions.map((q, i) => {
      const answers = game.players.flatMap(p => p.answers.filter(a => a.index === i && a.finalized));
      const correct = answers.filter(a => a.correct).length;
      return { number: i + 1, prompt: q.prompt, correct, total: answers.length,
        accuracy: answers.length ? Math.round(100 * correct / answers.length) : null };
    })
  };
}
function cell(value) {
  let s = String(value ?? '');
  if (/^[\s]*[=+\-@]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function reportCsv(report) {
  const rows = [['Quiz', report.title], ['Room', report.pin], ['Status', report.phase], [],
    ['Player', 'Team', 'Score', 'Correct', 'Answered', 'Tab switches', 'Redemption points'],
    ...report.players.map(p => [p.name, p.team, p.score, p.correct, p.answered, p.visibility, p.redemption]), [],
    ['Question', 'Prompt', 'Correct', 'Responses', 'Accuracy (%)'],
    ...report.questions.map(q => [q.number, q.prompt, q.correct, q.total, q.accuracy ?? ''])];
  return rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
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
