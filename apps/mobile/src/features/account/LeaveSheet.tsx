/** Keep this phone's data or remove it, when leaving an account. */
import { Button, Sheet, Text } from '@/ui';

import { useAccount } from './account';
import { ACCOUNT_GONE } from './messages';
import { useToastAttempt } from './useAttempt';

export function LeaveSheet({
  visible,
  reason,
  onClose,
  onTryAgain,
}: {
  visible: boolean;
  /** `accountGone`: the account no longer exists, so kept data may join any account. */
  reason: 'signOut' | 'accountGone';
  onClose: () => void;
  /** Sends what is waiting once more; only offered while entries haven't reached the server. */
  onTryAgain?: () => void;
}) {
  const account = useAccount();
  const { busy, attempt } = useToastAttempt();
  const accountGone = reason === 'accountGone';
  const lost = account.counts.unsynced;

  const leave = (keep: boolean) =>
    attempt(async () => {
      await account.signOut({ keep, accountGone });
      onClose();
    });

  const remove = (
    <Button
      key="remove"
      label="Remove data and sign out"
      variant="destructive"
      onPress={() => void leave(false)}
      loading={busy}
      fullWidth
    />
  );
  const keep = (
    <Button
      key="keep"
      label="Keep data and sign out"
      variant={accountGone ? 'primary' : 'secondary'}
      onPress={() => void leave(true)}
      loading={busy}
      fullWidth
    />
  );

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={accountGone ? 'Account not found' : 'Sign out'}
    >
      {accountGone ? <Text>{ACCOUNT_GONE}</Text> : null}
      {lost > 0 ? (
        <Text>
          {lost} {lost === 1 ? "entry hasn't" : "entries haven't"} synced and will be lost if you
          remove this phone's data.
        </Text>
      ) : null}
      <Text>Keep a copy of your data on this phone, or remove it?</Text>
      <Text variant="caption" color="textMuted">
        {accountGone
          ? 'Kept data can join any account you sign in to or create next.'
          : 'Kept data can only join the same account when you sign in again.'}
      </Text>
      {/* With the account gone, this phone may hold the only copy, so keeping it comes first. */}
      {accountGone ? [keep, remove] : [remove, keep]}
      {lost > 0 && onTryAgain ? (
        <Button label="Try syncing again" variant="ghost" onPress={onTryAgain} fullWidth />
      ) : null}
      <Button label="Cancel" variant="ghost" onPress={onClose} fullWidth />
    </Sheet>
  );
}
