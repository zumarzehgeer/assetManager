import { fireEvent, screen } from '@testing-library/react-native';
import { ChevronLeft } from 'lucide-react-native';

import { renderWithTheme } from '@/test/render';

import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('tells screen readers when it is disabled, and ignores taps', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <IconButton icon={ChevronLeft} label="Back" onPress={onPress} disabled />,
    );

    const button = screen.getByRole('button', { name: 'Back' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
