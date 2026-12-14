/**
 * The app-lock PIN, kept in the phone's secure storage. A PIN being there is what turns the
 * lock on: secure storage is left out of Android's backup, so a restored phone starts
 * unlocked instead of asking for a PIN it no longer has (plan section 8).
 */
import * as SecureStore from 'expo-secure-store';

const KEY = 'app_lock_pin';

export const PIN_PATTERN = /^\d{4,8}$/;

export const readPin = () => SecureStore.getItemAsync(KEY);
export const savePin = (pin: string) => SecureStore.setItemAsync(KEY, pin);
export const deletePin = () => SecureStore.deleteItemAsync(KEY);
