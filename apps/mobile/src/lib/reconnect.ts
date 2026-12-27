/** Tells when the phone has a network again, and not each time something small about it changes. */

export interface NetworkState {
  isConnected: boolean | null;
  isInternetReachable?: boolean | null;
  type?: string;
}

/**
 * Wraps `listener` so it runs only when a connection comes back: the phone was offline, could
 * not reach the internet, or moved to another kind of network. The first state is only noted.
 */
export function onReconnect(listener: () => void) {
  let before: NetworkState | undefined;
  return (now: NetworkState) => {
    const last = before;
    before = now;
    if (!last || !now.isConnected || now.isInternetReachable === false) return;
    if (!last.isConnected || last.isInternetReachable === false || last.type !== now.type) {
      listener();
    }
  };
}
