// Looks for secrets in what the repo tracks and, when given a folder, in a built app bundle
// (plan Phase 9: "no secrets in the repo or the app bundle").
//
//   node scripts/scan-secrets.mjs                 every file git tracks
//   node scripts/scan-secrets.mjs <folder>        every file in that folder (a bundle)
//
// Test files are scanned too: a real key pasted into a test is still a leaked key. A test that
// needs a fake one writes it in pieces (`'sk_' + 'live_...'`) so it does not look like a key.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** What a secret looks like. The app's public keys (RevenueCat goog_, Sentry DSN) are meant to ship. */
const PATTERNS = [
  // A real key has its base64 body right after the header; a library that merely mentions the
  // header (a bundled crypto package) is followed by a quote or more code.
  ['a private key', /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----(?:\s|\\n|\\r)*[A-Za-z0-9+/]{40,}/],
  ['a RevenueCat secret key', /\bsk_(?:live|test)?_?[A-Za-z0-9]{20,}/],
  ['a Resend key', /\bre_(?:[A-Za-z0-9]{8,}_[A-Za-z0-9]{12,}|[A-Za-z0-9]{24,})\b/],
  ['a Sentry auth token', /\bsntry[su]_[A-Za-z0-9+/=]{30,}/],
  ['an AWS key', /\bAKIA[0-9A-Z]{16}\b/],
  ['a GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}/],
  ['a Google Play service account', /"type"\s*:\s*"service_account"/],
  ['a keystore password', /\b(?:keystore|key)Password["']?\s*[:=]\s*["'][^"']{4,}["']/i],
  // The password is at least 6 characters, so a placeholder like `p` never matches.
  [
    'a database password',
    /postgres(?:ql)?:\/\/[^:\s/]+:(?!local_dev_only)[^@\s]{6,}@(?!localhost|127\.0\.0\.1)/,
  ],
  // A value written in an env file, a shell line or YAML, not one read from the host's secret
  // store (`${{ secrets.X }}`, `$X`). A quoted `KEY: 'x'` in code is a test's fake config.
  [
    'a server or build secret',
    /\b(?:JWT_SECRET|REVENUECAT_SECRET_KEY|SENTRY_AUTH_TOKEN|EXPO_TOKEN|RESEND_API_KEY)(?:\s*=\s*["']?|:[ \t]+)(?!local_dev_only|\$|["'])[A-Za-z0-9+/_.-]{20,}/,
  ],
];

/** Only this script, which spells the patterns out. */
const SKIP = [/^scripts\/scan-secrets\.mjs$/, /^package-lock\.json$/];
/** Read as text, so the app's Hermes bytecode (`.hbc`, the app's only JavaScript) is checked. */
const BINARY = /\.(png|jpe?g|gif|webp|ttf|otf|zip|jar|keystore|jks|so|bin)$/i;
const CODE = /\.(js|hbc|bundle)$/i;

function scanText(name, text) {
  const found = [];
  for (const [what, pattern] of PATTERNS) {
    if (pattern.test(text)) found.push(`${name}: looks like ${what}`);
  }
  return found;
}

function filesIn(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    return entry.isDirectory() ? filesIn(path) : [path];
  });
}

function main() {
  const folder = process.argv[2];
  const names = folder
    ? filesIn(folder)
    : execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
        .split('\0')
        .filter(Boolean);
  const problems = [];
  let scanned = 0;
  let code = 0;
  for (const name of names) {
    if (BINARY.test(name) || (!folder && SKIP.some((skip) => skip.test(name)))) continue;
    // Git lists a file that is deleted but not yet committed.
    if (!existsSync(name) || statSync(name).size > 50 * 1024 * 1024) continue;
    scanned += 1;
    if (CODE.test(name)) code += 1;
    // latin1 keeps every byte, so a bytecode file is searched as the strings inside it.
    problems.push(...scanText(name, readFileSync(name, 'latin1')));
  }
  if (problems.length > 0) {
    console.error('Possible secrets:\n' + problems.map((p) => ' - ' + p).join('\n'));
    process.exit(1);
  }
  // A bundle with no JavaScript in it means the scan looked at nothing that matters.
  if (folder && code === 0) {
    console.error(`No JavaScript found in ${folder}, so nothing real was scanned.`);
    process.exit(1);
  }
  console.log(`No secrets found in ${scanned} files${folder ? ` (${code} of them code)` : ''}.`);
}

main();
