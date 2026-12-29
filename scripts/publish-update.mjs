// Publishes an over-the-air update: npm run update -- <preview|production> "What it fixes"
// Use this, never `eas update` itself, which ignores the settings in eas.json: an update made
// that way reaches no phone, or turns sync off (docs/ARCHITECTURE.md, "Over-the-air updates").
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import settings from '../apps/mobile/release/settings.js';

const mobile = fileURLToPath(new URL('../apps/mobile/', import.meta.url));
const fail = (why) => {
  console.error(why);
  process.exit(1);
};

const [channel, message, ...rest] = process.argv.slice(2);
let env;
try {
  env = settings.updateEnv(JSON.parse(readFileSync(`${mobile}eas.json`, 'utf8')), channel);
} catch (error) {
  fail(error.message);
}
if (!message || rest.length > 0) fail('Say what it fixes, in quotes, after the channel.');

// What phones run must be something git has.
const changed = spawnSync('git', ['status', '--porcelain', '--untracked-files=no'], {
  cwd: mobile,
  encoding: 'utf8',
});
if (changed.status !== 0) fail('Could not ask git what has changed.');
if (changed.stdout.trim()) fail(`Commit these first:\n${changed.stdout}`);

// npm's own script, run by Node: no shell, so nothing in the message can be read as a command.
const npm = process.env.npm_execpath;
if (!npm) fail('Run it with npm: npm run update -- <channel> "What it fixes"');

const { status } = spawnSync(
  process.execPath,
  [
    ...[npm, 'exec', '--yes', '--', 'eas-cli@latest', 'update'],
    ...['--channel', channel, '--environment', channel, '--platform', 'android'],
    // Or the last export's settings could still be in the cached JavaScript.
    ...['--clear-cache', '--message', message],
  ],
  { cwd: mobile, stdio: 'inherit', env: { ...process.env, ...env } },
);
process.exit(status ?? 1);
