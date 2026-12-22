import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, relative, isAbsolute } from 'node:path';
const root = resolve('dist');
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const entries = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(m => m[1]);
if (!entries.includes('./src/app.js') || !entries.includes('./styles.css')) {
  throw new Error('The HTML entry point must reference the local app and stylesheet.');
}
const seen = new Set();
function check(file) {
  const rel = relative(root, file);
  if (rel.startsWith('..') || isAbsolute(rel) || !existsSync(file)) throw new Error('Missing or invalid asset: ' + file);
  if (seen.has(file)) return;
  seen.add(file);
  if (!file.endsWith('.js')) return;
  const source = readFileSync(file, 'utf8');
  for (const m of source.matchAll(/\b(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g)) check(resolve(dirname(file), m[1]));
}
for (const entry of entries) check(resolve(root, entry));
console.log('Verified ' + seen.size + ' static assets and module imports.');
