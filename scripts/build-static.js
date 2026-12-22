import { cpSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const output = resolve('dist');
mkdirSync(output, { recursive: true });
for (const name of ['index.html', 'styles.css', 'content', 'src']) {
  cpSync(resolve(name), resolve(output, name), { recursive: true });
}
