import { validateQuiz } from './quiz-data.js';
import { GameError } from './game.js';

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
  try {
    const data = await response.json();
    const text = (data.output ?? []).flatMap(x => x.content ?? []).find(x => x.type === 'output_text')?.text;
    const quiz = JSON.parse(text);
    if (quiz.questions?.length !== 10 || quiz.questions.some(q => q.options?.length !== 4)) throw new Error();
    return validateQuiz(quiz);
  } catch { throw new GameError('The generation service did not return a valid quiz. Try again.', 502); }
}
