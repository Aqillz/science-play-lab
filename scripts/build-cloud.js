import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const out = resolve('cloud-assets');
mkdirSync(resolve(out,'play'),{ recursive:true });
for (const name of ['index.html','styles.css','src','content'])
  cpSync(resolve(name),resolve(out,name),{ recursive:true });
for (const name of ['index.html','client.js','live.css'])
  cpSync(resolve('multiplayer',name),resolve(out,'play',name));
const index = resolve(out,'index.html');
writeFileSync(index,readFileSync(index,'utf8').replace('</head>','  <meta name="science-play-live" content="/play/">\n</head>'));
await build({ entryPoints:['cloud/pdf-import.js'], outfile:resolve(out,'play/pdf-import.js'),
  bundle:true, format:'esm', platform:'browser', target:'es2022', minify:true });
cpSync(resolve('node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),resolve(out,'play/pdf.worker.min.mjs'));
writeFileSync(resolve(out,'_headers'), '/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: same-origin\n  Content-Security-Policy: default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; connect-src \'self\' ws: wss:; worker-src \'self\' blob:; img-src \'self\' data:; object-src \'none\'; base-uri \'self\'; frame-ancestors \'none\'\n');
console.log('Built Cloudflare assets.');
