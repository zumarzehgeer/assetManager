// Fails on any high or critical advisory in what ships, except the ones listed
// below. npm audit has no way to ignore one advisory, so we read its JSON.
import { spawnSync } from 'node:child_process';

// GHSA-rwwr-mcmf-whxp: plist < 5.0.1, reached only through Expo's build tooling
// (expo-sharing > config-plugins > xcode > simple-plist). It parses iOS project
// files at build time; this app is Android only and nothing ships it.
// Remove this once Expo's tooling moves to a patched plist.
// GHSA-42h4-gpjh-8xhf and GHSA-67qx-9g9r-35qr: domutils <= 4.0.2 (heavy CPU on huge or deeply
// nested documents; a feed parser's media objects). Reached only through react-native-svg >
// css-select, whose markup-parsing paths the app never uses: it only draws its bundled icons
// (lucide-react-native) and passes no markup from outside.
// Remove these once react-native-svg moves to a patched domutils.
const ALLOWED = new Set(['GHSA-rwwr-mcmf-whxp', 'GHSA-42h4-gpjh-8xhf', 'GHSA-67qx-9g9r-35qr']);

const run = spawnSync('npm audit --omit=dev --json', {
  encoding: 'utf8',
  shell: true,
  maxBuffer: 64 * 1024 * 1024,
});
let report;
try {
  report = JSON.parse(run.stdout);
} catch {
  console.error('Could not read npm audit output.\n' + run.stdout + run.stderr);
  process.exit(1);
}
if (report.error) {
  console.error('npm audit failed: ' + (report.error.summary ?? report.error.code));
  process.exit(1);
}

const blocking = new Map();
for (const [name, vuln] of Object.entries(report.vulnerabilities ?? {})) {
  for (const via of vuln.via) {
    if (typeof via === 'string') continue; // a package pulled in by another one
    if (via.severity !== 'high' && via.severity !== 'critical') continue;
    const id = via.url?.split('/').pop() ?? String(via.source);
    if (!ALLOWED.has(id)) blocking.set(id, `${name}: ${via.title} (${via.url})`);
  }
}

if (blocking.size > 0) {
  console.error('High or critical advisories in what ships:');
  for (const line of blocking.values()) console.error(' - ' + line);
  process.exit(1);
}
console.log(`No blocking advisories (${ALLOWED.size} allowed, see scripts/audit-shipped.mjs).`);
