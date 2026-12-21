/**
 * Asks, wherever the person is, what to do when the server says the sign-in has run out or the
 * account is gone (plan section 7, point 8). Stays quiet while the app is locked, and while the
 * sign-in screen is already up.
 */
import { router, usePathname } from 'expo-router';
import { useState } from 'react';

import { useAppLock } from '@/features/lock';
import { ConfirmDialog } from '@/ui';

import { useAccount, type Problem } from './account';
import { LeaveSheet } from './LeaveSheet';
import { SIGN_IN_RAN_OUT } from './messages';

export function AccountPrompts() {
  const { problem } = useAccount();
  const { locked } = useAppLock();
  const signingIn = usePathname() === '/sign-in';
  /** The problem the person has put off, so asking doesn't repeat until it comes back. */
  const [putOff, setPutOff] = useState<Problem | null>(null);
  // Set while drawing, as React allows, so the first draw after the problem clears is correct.
  if (problem === null && putOff !== null) setPutOff(null);

  const asking = !locked && problem !== null && problem !== putOff ? problem : null;
  const close = () => setPutOff(problem);

  return (
    <>
      <ConfirmDialog
        visible={asking === 'sign_in_again' && !signingIn}
        title="Sign in again"
        message={SIGN_IN_RAN_OUT}
        confirmLabel="Sign in"
        cancelLabel="Not now"
        onConfirm={() => {
          close();
          router.push('/sign-in');
        }}
        onCancel={close}
      />
      <LeaveSheet visible={asking === 'account_deleted'} reason="accountGone" onClose={close} />
    </>
  );
}
