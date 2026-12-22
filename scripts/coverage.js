import { writeFileSync } from 'node:fs';
import y2 from '../content/year-2.js';
import y4 from '../content/year-4.js';
import y6 from '../content/year-6.js';
let out='# Curriculum coverage\n\nThe unit order and scope follow the supplied KSSR (Semakan 2017) outline. Question IDs below identify the actual tagged assessments. A topic without a question is overview-only. The three featured games also cover Year 2 Unit 7, Year 4 Unit 5 and Year 6 Unit 7.\n\n## Verification notes\n\nThe MOE circular [KPM Bil. 6/2024](https://www.moe.gov.my/storage/files/shares/pekeliling_dan_garis_panduan/surat_siaran/bahagian-pengurusan-sekolah-harian/Surat%20Siaran%20KPM%20Bil.%206%202024%20Pelaksanaan%20Dokumen%20Penjajaran%20Kurikulum%20Standard%20Sekolah%20Rendah%20Edisi%203%20Sains%20Dan%20Math%20Tahap%201.pdf) was checked for context. It describes the updated Level I alignment edition. The supplied map remains the specification. Full unit-by-unit comparison with official DSKP texts could not be completed from the MOE download endpoint. Confirm individual units and any changes in the Level I edition with the current DSKP before formal use. No endorsement or exact assessment alignment is claimed.\n\n';
for(const units of [y2,y4,y6]){
 out+='## Year '+units[0].year+'\n\n';
 for(const u of units){
  out+='### '+u.number+'. '+u.title+' ('+u.malay+')\n\n';
  u.topics.forEach((t,i)=>{const qs=u.questions.filter(q=>q.topics.includes(i));out+='- '+t+' — '+(qs.length?qs.map(q=>q.id).join(', '):'Overview only')+'\n';});
  out+='\n';
 }
}
writeFileSync(new URL('../CURRICULUM.md',import.meta.url),out);
