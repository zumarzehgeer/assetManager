import { Platform } from 'react-native';

/** The longest name the server takes. */
const LONGEST = 80;

/** Such as "Google Pixel 9": names this phone in the account's list of signed-in phones. */
export function deviceName(): string | undefined {
  const { Brand, Model } = Platform.constants as { Brand?: string; Model?: string };
  return [Brand, Model].filter(Boolean).join(' ').trim().slice(0, LONGEST) || undefined;
}
