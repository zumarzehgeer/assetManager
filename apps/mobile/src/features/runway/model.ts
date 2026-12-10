/** Runway in words (plan 5.4), kept apart from how it looks. */
import { formatMonth, monthOf, type Runway } from '@asset-manager/core';

/** Either of runway's two figures; only the essentials one can be "no-essentials". */
export type Figure = Extract<Runway, { status: 'ok' }>['essential'];

export interface Answer {
  /** The line above the answer. */
  lead: string;
  value: string;
  detail: string;
}

/** Rounded down, so the cash never sounds like it lasts longer than it does. */
export function monthsText(months: number): string {
  const whole = Math.floor(months);
  if (whole < 1) return 'less than a month';
  if (whole === 1) return '1 month';
  return whole < 24 ? `${whole} months` : `${Math.floor(whole / 12)} years`;
}

/** `basis` finishes the sentence: "on essentials alone", "at your usual spending". */
export function describeRunway(figure: Figure, basis: string): Answer {
  const lead = 'How long your cash lasts';
  switch (figure.status) {
    case 'lasts':
      return {
        lead: 'Your cash lasts until about',
        value: formatMonth(monthOf(figure.date)),
        detail: `${figure.months < 1 ? 'Less than a month' : `About ${monthsText(figure.months)}`} ${basis}`,
      };
    case 'not-running-down':
      return { lead, value: 'Not running down', detail: `Your cash isn't running out ${basis}` };
    case 'out-of-cash':
      return { lead, value: 'Out of cash', detail: "Update your balance if that's not right" };
    case 'no-essentials':
      return {
        lead,
        value: 'Set your essentials',
        detail: "Say what you can't cut, and what it costs",
      };
  }
}
