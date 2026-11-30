import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const mobile = resolve(root, 'apps/mobile');
const require = createRequire(import.meta.url);
const supabasePackage = require.resolve('supabase/package.json');
const supabaseCli = resolve(dirname(supabasePackage), require(supabasePackage).bin.supabase);

function runCli(cli, args, { cwd = root, env = process.env, capture = false } = {}) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd,
    env,
    encoding: 'utf8',
    stdio: capture ? ['inherit', 'pipe', 'inherit'] : 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 130);
  return result.stdout;
}

function startDatabase() {
  const docker = spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], { stdio: 'ignore' });
  if (docker.status !== 0) throw new Error('Start Docker Desktop or your Docker daemon, then rerun the dev command.');

  const env = { ...process.env };
  if (process.platform === 'win32') {
    // The CLI can fail to create its setup directory under the Windows user temp directory.
    const temp = resolve(root, 'supabase/.temp/windows');
    mkdirSync(temp, { recursive: true });
    env.TEMP = temp;
    env.TMP = temp;
  }

  console.log('Starting local Supabase in Docker...');
  runCli(supabaseCli, ['start', '--output', 'json'], { env, capture: true });
  runCli(supabaseCli, ['migration', 'up', '--local'], { env });
}

function startExpo(args) {
  const output = runCli(supabaseCli, ['status', '--output', 'json'], { capture: true });
  const { API_URL: url, PUBLISHABLE_KEY: publishableKey, ANON_KEY: anonKey } = JSON.parse(output);
  const key = publishableKey || anonKey;
  if (!url || !key) throw new Error('Supabase did not report a local API URL and public key.');

  const expoCli = createRequire(resolve(mobile, 'package.json')).resolve('expo/bin/cli');
  console.log('Starting Expo with local Supabase at ' + url);
  runCli(expoCli, ['start', ...args], {
    cwd: mobile,
    env: {
      ...process.env,
      EXPO_PUBLIC_SUPABASE_URL: url,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
    },
  });
}

try {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'db') startDatabase();
  else if (command === 'expo') startExpo(args);
  else throw new Error('Expected the db or expo command.');
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
