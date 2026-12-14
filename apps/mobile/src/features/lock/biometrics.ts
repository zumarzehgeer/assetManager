import * as LocalAuthentication from 'expo-local-authentication';

/** Whether a fingerprint or face is set up on this phone. */
export async function hasBiometrics(): Promise<boolean> {
  return (
    (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())
  );
}

/** Fingerprint or face only: the fallback is the app's own PIN. */
export async function askBiometrics(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Unlock Asset Manager',
    cancelLabel: 'Use PIN',
    disableDeviceFallback: true,
  });
  return result.success;
}

/** For a forgotten PIN: the phone's own screen lock proves it is you. */
export async function askPhoneLock(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Unlock with your phone's screen lock",
  });
  return result.success;
}
