import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { MonthSwitcher } from './MonthSwitcher';
import { Switch } from './Switch';

describe('MonthSwitcher', () => {
  it('goes back and forward', async () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    await renderWithTheme(
      <MonthSwitcher label="November 2026" onPrevious={onPrevious} onNext={onNext} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next month' }));

    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('does not go past the current month', async () => {
    const onNext = jest.fn();
    await renderWithTheme(
      <MonthSwitcher label="December 2026" onPrevious={jest.fn()} onNext={onNext} nextDisabled />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Next month' }));

    expect(onNext).not.toHaveBeenCalled();
  });
});

describe('Switch', () => {
  it('toggles when the row label is tapped', async () => {
    const onValueChange = jest.fn();
    await renderWithTheme(<Switch label="App lock" value={false} onValueChange={onValueChange} />);

    await fireEvent.press(screen.getByText('App lock'));

    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});
