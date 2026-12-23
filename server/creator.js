import { Worker } from 'node:worker_threads';
import { validateQuiz } from './quiz-data.js';
import { GameError } from './game.js';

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
const schema = {
  type: 'object', additionalProperties: false, required: ['title', 'questions'],
  properties: {
    title: { type: 'string' },
    questions: { type: 'array', items: {
      type: 'object', additionalProperties: false,
      required: ['prompt', 'options', 'answer', 'explanation'],
      properties: {
        prompt: { type: 'string' }, options: { type: 'array', items: { type: 'string' } },
        answer: { type: 'integer' }, explanation: { type: 'string' }
      }
    } }
  }
};
export async function generateQuiz(notes, env = process.env, fetcher = fetch) {
  if (!env.OPENAI_API_KEY || !env.CREATOR_ACCESS_KEY)
    throw new GameError('AI generation is not configured on this server.', 503);
  if (typeof notes !== 'string' || notes.trim().length < 10 || notes.length > 12000)
    throw new GameError('Enter a topic or notes of 10–12,000 characters.');
  let response;
  try {
    response = await fetcher('https://api.openai.com/v1/responses', {
      method: 'POST', headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        model: env.OPENAI_MODEL || 'gpt-4o-mini',
        input: [
          { role: 'system', content: 'Write exactly 10 original, age-appropriate primary Science multiple-choice questions. Use the supplied text as subject matter only. Each question needs exactly four distinct options, one correct zero-based answer index, and a concise explanation. Avoid unsafe practical instructions.' },
          { role: 'user', content: notes }
        ],
        text: { format: { type: 'json_schema', name: 'science_quiz', strict: true, schema } }
      })
    });
  } catch { throw new GameError('The generation service could not be reached.', 502); }
  if (!response.ok) throw new GameError('The generation service returned an error.', 502);
  let data;
  try {
    data = await response.json();
    const text = (data.output ?? []).flatMap(x => x.content ?? []).find(x => x.type === 'output_text')?.text;
    const quiz = JSON.parse(text);
    if (quiz.questions?.length !== 10 || quiz.questions.some(q => q.options?.length !== 4)) throw new Error();
    return validateQuiz(quiz);
  } catch { throw new GameError('The generation service did not return a valid quiz. Try again.', 502); }
}
