/** Sign-in and sign-up share this: ask before another account's data goes, then carry on. */
import { router, type Href } from 'expo-router';
import { useState } from 'react';

import { useAccount, type Entered } from './account';
import { WipeDialog } from './WipeDialog';

export function useWipePrompt(
  /** Where to go once this phone belongs to the new account. */
  next: Href,
  /** The form's busy-and-failure wrapper, so a failure shows on the form. */
  attempt: (work: () => Promise<void>) => Promise<void>,
) {
  const account = useAccount();
  /** Entries that would be lost by taking over this phone; null while nothing is being asked. */
  const [unsynced, setUnsynced] = useState<number | null>(null);

  return {
    /** What to do with the answer to signing in or signing up. */
    settle(entered: Entered) {
      if (entered.needsWipe) setUnsynced(entered.unsynced);
      else router.replace(next);
    },
    dialog: (
      <WipeDialog
        unsynced={unsynced}
        onConfirm={() => {
          setUnsynced(null);
          void attempt(async () => {
            await account.confirmSwitch();
            router.replace(next);
          });
        }}
        onCancel={() => {
          setUnsynced(null);
          void attempt(account.cancelSwitch);
        }}
      />
    ),
  };
}
