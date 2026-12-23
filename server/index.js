import { createLabServer } from './app.js';

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535.');
const lab = createLabServer({ dbPath: process.env.DATA_PATH || undefined });
lab.server.listen(port, process.env.HOST || '0.0.0.0', () => {
  console.log('Science Play Lab is listening on port ' + port + '.');
});
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await lab.close();
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
