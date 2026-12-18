import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';
import { ThemeProvider } from '@/theme';

import { Tour } from './Tour';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

let mockDone: string | null | undefined = null;
const mockSetSetting = jest.fn(async () => {});
jest.mock('@/db', () => ({
  TOUR_DONE: 'tour_done',
  useSetting: () => mockDone,
  setSetting: (...args: unknown[]) => mockSetSetting(...(args as [])),
}));

const PROPS = { fabBottom: 72, tabs: ['index', 'entries', 'assets', 'more'] };
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));

beforeEach(() => {
  jest.clearAllMocks();
  mockDone = null;
});

it('points at the four ways around, one at a time, then remembers it was seen', async () => {
  await renderWithTheme(<Tour {...PROPS} />);
  expect(screen.getByText('Add money in or out')).toBeOnTheScreen();
  expect(screen.getByText('1 of 4')).toBeOnTheScreen();

  await press('Next');
  expect(screen.getByText('Everything you logged')).toBeOnTheScreen();
  await press('Next');
  expect(screen.getByText('What earns for you')).toBeOnTheScreen();
  await press('Next');
  expect(screen.getByText('Everything else')).toBeOnTheScreen();
  expect(mockSetSetting).not.toHaveBeenCalled();

  await press('Got it');
  expect(mockSetSetting).toHaveBeenCalledWith('tour_done', 'yes');
});

it('can be skipped from the first tip', async () => {
  await renderWithTheme(<Tour {...PROPS} />);
  await press('Skip tour');
  expect(mockSetSetting).toHaveBeenCalledWith('tour_done', 'yes');
});

it('starts again from the first tip when asked for again', async () => {
  const view = await renderWithTheme(<Tour {...PROPS} />);
  const again = () => (
    <ThemeProvider initialPreference="light">
      <Tour {...PROPS} />
    </ThemeProvider>
  );
  await press('Next');
  await press('Skip tour');
  mockDone = 'yes';
  await view.rerender(again());
  mockDone = 'no';
  await view.rerender(again());
  expect(screen.getByText('1 of 4')).toBeOnTheScreen();
});

it.each([['yes'], [undefined]])('stays away when the setting is %s', async (done) => {
  mockDone = done;
  await renderWithTheme(<Tour {...PROPS} />);
  expect(screen.queryByText('Add money in or out')).toBeNull();
});

it('goes back a tip with the phone’s Back button, without ending the tour', async () => {
  await renderWithTheme(<Tour {...PROPS} />);
  await press('Next');
  await fireEvent(screen.getByText('Everything you logged'), 'requestClose');
  expect(screen.getByText('1 of 4')).toBeOnTheScreen();
  expect(mockSetSetting).not.toHaveBeenCalled();
});

it('can be asked for again even if remembering it failed', async () => {
  mockSetSetting.mockRejectedValueOnce(new Error('disk full'));
  const view = await renderWithTheme(<Tour {...PROPS} />);
  await press('Skip tour');
  mockDone = 'no';
  await view.rerender(
    <ThemeProvider initialPreference="light">
      <Tour {...PROPS} />
    </ThemeProvider>,
  );
  expect(screen.getByText('1 of 4')).toBeOnTheScreen();
});
