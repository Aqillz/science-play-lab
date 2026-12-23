import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf.mjs';

GlobalWorkerOptions.workerSrc = '/play/pdf.worker.min.mjs';

export async function readPdf(file) {
  if (!file || file.size > 5 * 1024 * 1024) throw new Error('Choose a PDF of at most 5 MB.');
  const data = new Uint8Array(await file.arrayBuffer());
  const task = getDocument({ data, isEvalSupported:false, disableFontFace:true, useSystemFonts:true });
  let doc;
  try {
    doc = await task.promise;
    let text = '';
    for (let i = 1; i <= Math.min(doc.numPages,30) && text.length < 12000; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map(item => item.str || '').join(' ') + '\n';
    }
    if (!text.trim()) throw new Error('No readable text found. Scanned PDFs need OCR first.');
    return text.slice(0,12000);
  } finally {
    if (doc) await doc.destroy();
    else await task.destroy();
  }
}
