import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const npmBin = isWin ? 'npm.cmd' : 'npm';

function runProcess(name, args, cwd) {
  const child = spawn(npmBin, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin,
  });
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${name}] arrêté avec le code ${code}`);
    }
  });
  return child;
}

const server = runProcess('server', ['run', 'dev'], path.join(rootDir, 'server'));
const client = runProcess('client', ['run', 'dev'], path.join(rootDir, 'client'));

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
