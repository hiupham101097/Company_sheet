import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const child = spawn(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'),
  'dev', '--ip', '127.0.0.1', '--port', '5000', '--var', 'LOCAL_DEMO:true'], {
  stdio: 'inherit',
  env: { ...process.env, CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false' }
});

child.on('exit', (code) => { process.exitCode = code ?? 1; });
child.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
process.once('SIGINT', () => child.kill('SIGINT'));
process.once('SIGTERM', () => child.kill('SIGTERM'));
