import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { renderWithTheme } from '@/test/render';

import { AmountKeypad, displayAmount, spokenAmount } from './AmountKeypad';

/** The keypad is controlled, so tests hold its value in state like a real screen would. */
function Harness({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <AmountKeypad value={value} onChange={setValue} />;
}

async function press(label: string) {
  await fireEvent.press(screen.getByRole('button', { name: label }));
}

function display() {
  return screen.getByTestId('amount-display');
}

describe('AmountKeypad', () => {
  it('starts empty, showing ₹0', async () => {
    await renderWithTheme(<Harness />);
    expect(display()).toHaveTextContent('₹0');
  });

  it('builds an amount from key presses, with Indian grouping', async () => {
    await renderWithTheme(<Harness />);
    for (const key of ['1', '2', '0', '0']) await press(key);
    expect(display()).toHaveTextContent('₹1,200');
  });

  it('accepts a decimal point and up to two decimals', async () => {
    await renderWithTheme(<Harness initial="45" />);
    await press('Decimal point');
    await press('5');
    await press('0');
    await press('9');
    expect(display()).toHaveTextContent('₹45.50');
  });

  it('adds two zeros with the double-zero key', async () => {
    await renderWithTheme(<Harness initial="5" />);
    await press('Double zero');
    expect(display()).toHaveTextContent('₹500');
  });

  it('deletes the last digit with backspace', async () => {
    await renderWithTheme(<Harness initial="450" />);
    await press('Delete last digit');
    expect(display()).toHaveTextContent('₹45');
  });

  it('clears everything on a long press of backspace', async () => {
    await renderWithTheme(<Harness initial="12345" />);
    await fireEvent(screen.getByRole('button', { name: 'Delete last digit' }), 'longPress');
    expect(display()).toHaveTextContent('₹0');
  });

  it('disables backspace when there is nothing to delete', async () => {
    await renderWithTheme(<Harness />);
    expect(screen.getByRole('button', { name: 'Delete last digit' })).toBeDisabled();
  });

  it('tells screen readers the typed amount', async () => {
    await renderWithTheme(<Harness initial="450" />);
    expect(screen.getByLabelText('Amount: 450 rupees')).toBeOnTheScreen();
  });
});

describe('displayAmount', () => {
  it.each([
    ['', '0'],
    ['0.', '0.'],
    ['.5', '0.5'],
    ['100000', '1,00,000'],
    ['100000.5', '1,00,000.5'],
    ['999999999.99', '99,99,99,999.99'],
  ])('"%s" → "%s"', (input, expected) => {
    expect(displayAmount(input)).toBe(expected);
  });
});

describe('AmountKeypad refused keys', () => {
  it('does not report a change when a key is refused (a third decimal)', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<AmountKeypad value="5.25" onChange={onChange} />);
    await press('1');
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('spokenAmount', () => {
  it.each([
    ['', 'empty'],
    ['450', '450 rupees'],
    ['450.5', '450 rupees 50 paise'],
    ['0.05', '5 paise'],
  ])('reads %j as %j', (input, expected) => {
    expect(spokenAmount(input)).toBe(expected);
  });
});
