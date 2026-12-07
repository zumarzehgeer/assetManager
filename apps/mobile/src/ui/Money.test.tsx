import { screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';
import { colors } from '@/theme';

import { Money } from './Money';

const MINUS = '−';

describe('Money', () => {
  it('shows an expense with a minus sign in the spending colour', async () => {
    await renderWithTheme(<Money paise={45050} kind="expense" />);
    const money = screen.getByText(`${MINUS}₹450.50`);
    expect(money).toHaveStyle({ color: colors.light.negative });
  });

  it('reads an expense aloud as a negative amount', async () => {
    await renderWithTheme(<Money paise={45050} kind="expense" />);
    expect(screen.getByLabelText('minus 450 rupees 50 paise')).toBeOnTheScreen();
  });

  it('shows income with a plus sign in the income colour', async () => {
    await renderWithTheme(<Money paise={1500000} kind="income" />);
    const money = screen.getByText('+₹15,000');
    expect(money).toHaveStyle({ color: colors.light.positive });
    expect(screen.getByLabelText('15000 rupees')).toBeOnTheScreen();
  });

  it('treats a stored negative expense the same as a positive one', async () => {
    await renderWithTheme(<Money paise={-45050} kind="expense" />);
    expect(screen.getByText(`${MINUS}₹450.50`)).toBeOnTheScreen();
  });

  it('takes the sign and colour of a net value from the value itself', async () => {
    await renderWithTheme(
      <>
        <Money paise={-1200000} kind="net" />
        <Money paise={800000} kind="net" />
      </>,
    );
    expect(screen.getByText(`${MINUS}₹12,000`)).toHaveStyle({ color: colors.light.negative });
    expect(screen.getByText('+₹8,000')).toHaveStyle({ color: colors.light.positive });
  });

  it('shows zero net without a sign, in the normal text colour', async () => {
    await renderWithTheme(<Money paise={0} kind="net" />);
    expect(screen.getByText('₹0')).toHaveStyle({ color: colors.light.text });
  });

  it('shows plain amounts without a sign, with Indian grouping', async () => {
    await renderWithTheme(<Money paise={10000000} />);
    const money = screen.getByText('₹1,00,000');
    expect(money).toHaveStyle({ color: colors.light.text });
    expect(screen.getByLabelText('100000 rupees')).toBeOnTheScreen();
  });

  it('uses tabular figures so amounts line up', async () => {
    await renderWithTheme(<Money paise={45050} kind="expense" />);
    expect(screen.getByText(`${MINUS}₹450.50`)).toHaveStyle({ fontVariant: ['tabular-nums'] });
  });

  it('marks an estimate with ≈, pencil colour and "about"', async () => {
    await renderWithTheme(<Money paise={18400000} estimate />);
    expect(screen.getByText('≈₹1,84,000')).toHaveStyle({ color: colors.light.pencil });
    expect(screen.getByLabelText('about 184000 rupees')).toBeOnTheScreen();
  });

  it('sets paise smaller at display sizes but reads the full amount', async () => {
    await renderWithTheme(<Money paise={12450050} variant="display" />);
    expect(screen.getByText('.50')).toHaveStyle({ fontSize: 24 });
    expect(screen.getByLabelText('124500 rupees 50 paise')).toBeOnTheScreen();
  });

  it('uses the dark palette in dark mode', async () => {
    await renderWithTheme(<Money paise={45050} kind="expense" />, 'dark');
    expect(screen.getByText(`${MINUS}₹450.50`)).toHaveStyle({ color: colors.dark.negative });
  });
});
