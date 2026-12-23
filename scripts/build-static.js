import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const output = resolve('dist');
mkdirSync(output, { recursive: true });
for (const name of ['index.html', 'styles.css', 'content', 'src']) {
  cpSync(resolve(name), resolve(output, name), { recursive: true });
}

// A separate server can be linked from the static practice site.
const liveUrl = process.env.SCIENCE_LIVE_URL || (existsSync('live-url.txt') ? readFileSync('live-url.txt','utf8').trim() : '');
if (liveUrl) {
  const url = new URL(liveUrl);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('SCIENCE_LIVE_URL must be an HTTPS URL without credentials.');
  const href = url.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const index = resolve(output, 'index.html');
  writeFileSync(index, readFileSync(index, 'utf8').replace('</head>', '  <meta name="science-play-live" content="' + href + '">\n</head>'));
}
