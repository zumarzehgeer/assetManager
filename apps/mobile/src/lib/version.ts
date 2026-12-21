/** Whether `version` is older than `minimum`; both are "major.minor.patch". */
export function isOlderVersion(version: string, minimum: string): boolean {
  const parts = (text: string) => text.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const have = parts(version);
  const need = parts(minimum);
  for (let i = 0; i < 3; i++) {
    const [a, b] = [have[i] ?? 0, need[i] ?? 0];
    if (a !== b) return a < b;
  }
  return false;
}
