/**
 * The sign-in, kept in the phone's secure storage. It is left out of Android's backup, so a
 * restored phone starts signed out rather than with a token it no longer owns.
 */
import * as SecureStore from 'expo-secure-store';

import type { SavedSession, TokenStore } from '@/lib';

const KEY = 'sync_session';

export const secureTokenStore: TokenStore = {
  async read() {
    const text = await SecureStore.getItemAsync(KEY);
    if (!text) return null;
    try {
      const saved = JSON.parse(text) as Partial<SavedSession>;
      return typeof saved.userId === 'string' && typeof saved.refreshToken === 'string'
        ? { userId: saved.userId, refreshToken: saved.refreshToken }
        : null;
    } catch {
      return null;
    }
  },
  async write(session: SavedSession | null) {
    if (session) await SecureStore.setItemAsync(KEY, JSON.stringify(session));
    else await SecureStore.deleteItemAsync(KEY);
  },
};
