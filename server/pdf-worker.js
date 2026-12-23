import { parentPort, workerData } from 'node:worker_threads';
import { PDFParse } from 'pdf-parse';

const parser = new PDFParse({ data: new Uint8Array(workerData) });
try {
  const result = await parser.getText({ first: 30 });
  parentPort.postMessage({ text: result.text });
} finally {
  await parser.destroy();
}
