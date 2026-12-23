import { writeFileSync } from 'node:fs';
import y2 from '../content/year-2.js';
import y4 from '../content/year-4.js';
import y6 from '../content/year-6.js';

const gameNotes = {
  'y2-u07': 'Circuit Builder explores a complete path, an open gap and conducting materials.',
  'y4-u05': 'Shadow Lab compares shadow size with a fixed torch and screen, then asks why an opaque object forms a shadow.',
  'y6-u07': 'Speed Track compares journeys and asks learners to calculate speed, distance and time.'
};

let out = `# Curriculum coverage

This map follows the supplied KSSR (Semakan 2017) Science outline for Years 2, 4 and 6. The units appear in the same order as they do in the app. Each topic lists the questions tagged for it, so a teacher can find a starting point for practice.

## Reading this map

An ID such as \`y6-u07-q02\` identifies Year 6, Unit 7, Question 2. A question may appear under more than one topic when it addresses both. **Overview only** means that no question is currently tagged for that topic. Tags describe where an idea is addressed and do not establish full coverage or mastery.

The featured games are described alongside their units. The question lists are generated from the quiz bank and do not count game challenges as quiz questions. The Year 6 Revision Challenge reuses 14 questions from the bank.

## Verification notes

The Ministry of Education Malaysia circular [KPM Bil. 6/2024](https://www.moe.gov.my/storage/files/shares/pekeliling_dan_garis_panduan/surat_siaran/bahagian-pengurusan-sekolah-harian/Surat%20Siaran%20KPM%20Bil.%206%202024%20Pelaksanaan%20Dokumen%20Penjajaran%20Kurikulum%20Standard%20Sekolah%20Rendah%20Edisi%203%20Sains%20Dan%20Math%20Tahap%201.pdf) was checked for context. It describes the updated Level I alignment edition. A full unit-by-unit comparison with the official DSKP texts could not be completed from the MOE download endpoint.

The supplied outline remains the basis for this project. Before using the map for formal planning, check the relevant DSKP and any Level I changes with your school’s curriculum materials. Science Play Lab is an independent resource and has no MOE endorsement or claim of exact assessment alignment.

## Limits to keep in mind

The bank samples ideas within each unit. Some broad topics have only one or two questions. For example, the Year 2 human reproduction question focuses on where a baby develops, and the Year 6 microbial growth question focuses on cooling. Teachers may need further examples and discussion for the wider topics. The map also includes text-based questions about diagrams, so drawing and interpreting a full diagram may need separate classroom practice.

## Year-by-year coverage

`;
for (const units of [y2, y4, y6]) {
  const total = units.reduce((sum, unit) => sum + unit.questions.length, 0);
  out += '### Year ' + units[0].year + '\n\n' + units.length + ' units and ' + total + ' practice questions.\n\n';
  for (const unit of units) {
    out += '#### ' + unit.number + '. ' + unit.title + ' (' + unit.malay + ')\n\n';
    out += unit.goal + ' **' + unit.questions.length + ' questions.**\n\n';
    if (gameNotes[unit.id]) out += '**Featured game** — ' + gameNotes[unit.id] + '\n\n';
    out += '**Topic and question IDs**\n\n';
    unit.topics.forEach((topic, index) => {
      const questions = unit.questions.filter(question => question.topics.includes(index));
      out += '- ' + topic + ' — ' + (questions.length ? questions.map(question => question.id).join(', ') : 'Overview only') + '\n';
    });
    out += '\n';
  }
}
out += '## Updating this map\n\nRun `npm run coverage` after changing the question bank. Review the generated IDs and topic tags against the actual questions before committing. See the [content guide](docs/CONTENT.md) for the question format.\n';
writeFileSync(new URL('../CURRICULUM.md', import.meta.url), out);
