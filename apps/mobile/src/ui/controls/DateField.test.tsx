import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { DateField } from './DateField';

const show = async (value = '2026-12-10') => {
  const onChange = jest.fn();
  await renderWithTheme(<DateField value={value} today="2026-12-10" onChange={onChange} />);
  return onChange;
};

describe('DateField', () => {
  it('picks yesterday in one tap', async () => {
    const onChange = await show();
    await fireEvent.press(screen.getByLabelText('Yesterday'));
    expect(onChange).toHaveBeenCalledWith('2026-12-09');
  });

  it('picks an earlier day from the calendar, but never a later one (F42)', async () => {
    const onChange = await show();
    await fireEvent.press(screen.getByLabelText('Another day'));
    await fireEvent.press(screen.getByLabelText('11 December 2026'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Next month')).toBeDisabled();

    await fireEvent.press(screen.getByLabelText('Previous month'));
    await fireEvent.press(screen.getByLabelText('30 November 2026'));
    expect(onChange).toHaveBeenCalledWith('2026-11-30');
  });

  it('shows the chosen date', async () => {
    await show('2026-11-03');
    expect(screen.getByLabelText('3 Nov 2026')).toBeSelected();
  });
});
