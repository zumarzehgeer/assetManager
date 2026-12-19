import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { renderWithTheme } from '@/test/render';

import { AmountField, groupAmount } from './AmountField';

describe('groupAmount', () => {
  it.each([
    ['', ''],
    ['4500', '4,500'],
    ['1500000', '15,00,000'],
    ['15,00,000', '15,00,000'],
    ['1500000.5', '15,00,000.5'],
    ['1500.', '1,500.'],
    // Left as typed, so the error can point at it.
    ['lots', 'lots'],
    ['1.2.3', '1.2.3'],
  ])('%s becomes %s', (typed, shown) => {
    expect(groupAmount(typed)).toBe(shown);
  });
});

it('groups the digits as you type, and hands back the number without commas', async () => {
  const seen = jest.fn();
  function Field() {
    const [value, setValue] = useState('');
    return (
      <AmountField
        label="Amount"
        value={value}
        onChangeText={(next) => {
          seen(next);
          setValue(next);
        }}
      />
    );
  }
  await renderWithTheme(<Field />);
  await fireEvent.changeText(screen.getByLabelText('Amount'), '15,00000');
  expect(seen).toHaveBeenLastCalledWith('1500000');
  expect(screen.getByLabelText('Amount').props.value).toBe('15,00,000');
  expect(screen.getByText('₹', { includeHiddenElements: true })).toBeOnTheScreen();
});
