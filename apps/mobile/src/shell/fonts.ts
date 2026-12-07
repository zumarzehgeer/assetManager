import { AnekLatin_400Regular } from '@expo-google-fonts/anek-latin/400Regular';
import { AnekLatin_500Medium } from '@expo-google-fonts/anek-latin/500Medium';
import { AnekLatin_600SemiBold } from '@expo-google-fonts/anek-latin/600SemiBold';

import { fontFamily } from '@/theme';

/**
 * The font files to load, keyed by the family names the tokens use.
 * Keying by `fontFamily` means a renamed token can never point at a font that wasn't loaded.
 */
export const fontAssets = {
  [fontFamily.regular]: AnekLatin_400Regular,
  [fontFamily.medium]: AnekLatin_500Medium,
  [fontFamily.semibold]: AnekLatin_600SemiBold,
};
