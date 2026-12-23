import { Worker } from 'node:worker_threads';
import { GameError } from './game.js';
export { generateQuiz } from './generator.js';

export async function extractPdf(encoded) {
  if (typeof encoded !== 'string' || encoded.length > 7000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
    throw new GameError('Upload a PDF of at most 5 MB.');
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > 5 * 1024 * 1024 || bytes.subarray(0, 5).toString() !== '%PDF-')
    throw new GameError('Upload a valid PDF of at most 5 MB.');
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./pdf-worker.js', import.meta.url), {
      workerData: bytes, resourceLimits: { maxOldGenerationSizeMb: 192 }
    });
    let settled = false;
    const timer = setTimeout(() => {
      settled = true; worker.terminate(); reject(new GameError('PDF processing timed out.'));
    }, 15000);
    const finish = () => { settled = true; clearTimeout(timer); worker.terminate(); };
    worker.once('message', data => {
      finish();
      if (!data.text?.trim()) reject(new GameError('No readable text found. Scanned PDFs need OCR first.'));
      else resolve(data.text.slice(0, 12000));
    });
    worker.once('error', () => { finish(); reject(new GameError('Could not read this PDF.')); });
    worker.once('exit', () => {
      if (!settled) { clearTimeout(timer); reject(new GameError('Could not read this PDF.')); }
    });
  });
}
