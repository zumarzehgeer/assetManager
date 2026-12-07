import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { Switch } from './Switch';

describe('Switch', () => {
  it('toggles when the row label is tapped', async () => {
    const onValueChange = jest.fn();
    await renderWithTheme(<Switch label="App lock" value={false} onValueChange={onValueChange} />);

    await fireEvent.press(screen.getByText('App lock'));

    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});
