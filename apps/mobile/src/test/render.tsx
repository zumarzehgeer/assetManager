import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ThemeProvider, type ThemePreference } from '@/theme';

/** Renders inside the app's ThemeProvider. Defaults to the light theme so colours are predictable. */
export function renderWithTheme(ui: ReactElement, preference: ThemePreference = 'light') {
  return render(<ThemeProvider initialPreference={preference}>{ui}</ThemeProvider>);
}
