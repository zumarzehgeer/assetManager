import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { CoverageStack } from './CoverageStack';

const ESSENTIALS = [
  { id: 'rent', label: 'Rent', paise: 1_200_000 },
  { id: 'groceries', label: 'Groceries', paise: 700_000 },
];

describe('CoverageStack', () => {
  it('states the answer in words for screen readers', async () => {
    await renderWithTheme(
      <CoverageStack essentials={ESSENTIALS} assetIncomePaise={1_500_000} periodLabel="in May" />,
    );
    expect(
      screen.getByLabelText(
        'Your assets paid for 78% of your essentials in May. Essentials total 19000 rupees',
      ),
    ).toBeOnTheScreen();
  });

  it('marks bills that are fully paid for, and how far the rest have got', async () => {
    await renderWithTheme(<CoverageStack essentials={ESSENTIALS} assetIncomePaise={1_500_000} />);
    expect(screen.getByLabelText('Rent, 12000 rupees, paid for')).toBeOnTheScreen();
    expect(screen.getByLabelText('Groceries, 7000 rupees, 42% paid for')).toBeOnTheScreen();
  });

  it('mentions spare income once every essential is paid for', async () => {
    await renderWithTheme(<CoverageStack essentials={ESSENTIALS} assetIncomePaise={2_000_000} />);
    expect(screen.getByText(/with ₹1,000 to spare/)).toBeOnTheScreen();
    // Screen readers hear it too, not only sighted users.
    expect(screen.getByLabelText(/with 1000 rupees to spare/)).toBeOnTheScreen();
  });

  it('explains what fills the bills when there is no asset income yet', async () => {
    await renderWithTheme(<CoverageStack essentials={ESSENTIALS} assetIncomePaise={0} />);
    expect(screen.getByText(/Log income from an asset/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/Log income from an asset/)).toBeOnTheScreen();
  });

  it('asks you to choose essentials when there are none', async () => {
    const onSetUpEssentials = jest.fn();
    await renderWithTheme(
      <CoverageStack essentials={[]} assetIncomePaise={0} onSetUpEssentials={onSetUpEssentials} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Choose essentials' }));
    expect(onSetUpEssentials).toHaveBeenCalled();
  });
});
