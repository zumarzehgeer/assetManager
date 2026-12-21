import { TextField, type TextFieldProps } from '@/ui';

/** The email box every account form shares. */
export function EmailField(props: Omit<TextFieldProps, 'label' | 'keyboardType'>) {
  return (
    <TextField
      label="Email"
      keyboardType="email-address"
      autoCapitalize="none"
      autoComplete="email"
      textContentType="emailAddress"
      {...props}
    />
  );
}
