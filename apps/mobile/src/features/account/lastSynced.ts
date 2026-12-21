/** "Just now", "5 min ago", "3 h ago" or "2 days ago". */
export function lastSyncedText(iso: string | null | undefined, now: Date): string {
  if (!iso) return 'Not synced yet';
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'Last synced just now';
  if (minutes < 60) return `Last synced ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Last synced ${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `Last synced ${days} ${days === 1 ? 'day' : 'days'} ago`;
}
