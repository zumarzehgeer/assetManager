import { describeRunway, monthsText } from './model';

describe('monthsText', () => {
  it('rounds down, and switches to years after two', () => {
    expect(monthsText(0.9)).toBe('less than a month');
    expect(monthsText(1.99)).toBe('1 month');
    expect(monthsText(8.9)).toBe('8 months');
    expect(monthsText(23.9)).toBe('23 months');
    expect(monthsText(40)).toBe('3 years');
  });
});

describe('describeRunway', () => {
  const basis = 'on essentials alone';

  it('names the month the cash runs out', () => {
    expect(describeRunway({ status: 'lasts', months: 8.4, date: '2027-08-20' }, basis)).toEqual({
      lead: 'Your cash lasts until about',
      value: 'August 2027',
      detail: 'About 8 months on essentials alone',
    });
  });

  it('does not say "about less than a month"', () => {
    expect(describeRunway({ status: 'lasts', months: 0.5, date: '2027-01-01' }, basis).detail).toBe(
      'Less than a month on essentials alone',
    );
  });

  it.each([
    ['not-running-down', 'Not running down'],
    ['out-of-cash', 'Out of cash'],
    ['no-essentials', 'Set your essentials'],
  ] as const)('answers %s in words', (status, value) => {
    expect(describeRunway({ status }, basis).value).toBe(value);
  });
});
