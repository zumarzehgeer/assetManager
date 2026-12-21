import { ConfirmDialog } from '@/ui';

/** Asks before another account's data is removed from this phone to make room (F33). */
export function WipeDialog({
  unsynced,
  onConfirm,
  onCancel,
}: {
  /** How many entries never reached the server, or null while nothing is being asked. */
  unsynced: number | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const lost =
    unsynced && unsynced > 0
      ? `, and ${unsynced} ${unsynced === 1 ? 'entry' : 'entries'} that never reached the server will be lost`
      : '';
  return (
    <ConfirmDialog
      visible={unsynced !== null}
      destructive
      title="Replace this phone's data?"
      message={`This phone holds another account's data. Signing in here removes it from this phone${lost}. Anything saved to that account stays there.`}
      confirmLabel="Remove it and continue"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
