import { groupIndian } from '@asset-manager/core';

import { TextField, type TextFieldProps } from './TextField';

/** Indian grouping for a rupee figure as it is typed. Anything else is left alone. */
export function groupAmount(text: string): string {
  const plain = text.replace(/,/g, '');
  const match = /^(\d+)(\.\d*)?$/.exec(plain);
  if (!match) return plain;
  return `${groupIndian(String(match[1]))}${match[2] ?? ''}`;
}

export type AmountFieldProps = Omit<TextFieldProps, 'keyboardType' | 'prefix' | 'value'> & {
  /** The figure without commas. */
  value: string;
  onChangeText: (value: string) => void;
};

/** A typed amount of rupees that reads "₹15,00,000" rather than "1500000". */
export function AmountField({ value, onChangeText, ...rest }: AmountFieldProps) {
  return (
    <TextField
      {...rest}
      prefix="₹"
      value={groupAmount(value)}
      onChangeText={(next) => onChangeText(next.replace(/,/g, ''))}
      keyboardType="decimal-pad"
    />
  );
}
