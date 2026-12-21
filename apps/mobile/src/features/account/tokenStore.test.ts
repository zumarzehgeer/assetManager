import * as SecureStore from 'expo-secure-store';

import { secureTokenStore } from './tokenStore';

jest.mock('expo-secure-store');
const store = jest.mocked(SecureStore);

describe('secureTokenStore', () => {
  it('saves and reads the sign-in', async () => {
    await secureTokenStore.write({ userId: 'u', refreshToken: 't' });
    expect(store.setItemAsync).toHaveBeenCalledWith(
      'sync_session',
      JSON.stringify({ userId: 'u', refreshToken: 't' }),
    );
    store.getItemAsync.mockResolvedValue(JSON.stringify({ userId: 'u', refreshToken: 't' }));
    expect(await secureTokenStore.read()).toEqual({ userId: 'u', refreshToken: 't' });
  });

  it('forgets it', async () => {
    await secureTokenStore.write(null);
    expect(store.deleteItemAsync).toHaveBeenCalledWith('sync_session');
  });

  it.each([null, '', 'not json', '{"userId":1}'])('reads %p as signed out', async (stored) => {
    store.getItemAsync.mockResolvedValue(stored);
    expect(await secureTokenStore.read()).toBeNull();
  });
});
