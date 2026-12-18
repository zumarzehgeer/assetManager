import { fireEvent, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { renderWithTheme } from '@/test/render';

import { CoachMark, type CoachMarkProps } from './CoachMark';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const show = async (props: Partial<CoachMarkProps> = {}) => {
  const handlers = { onAction: jest.fn(), onSkip: jest.fn() };
  await renderWithTheme(
    <CoachMark
      target={{ centerX: 60, bottom: 0, width: 80, height: 50 }}
      title="A tip"
      message="About one control."
      progress="1 of 2"
      actionLabel="Next"
      skipLabel="Skip tour"
      {...handlers}
      {...props}
    />,
  );
  return handlers;
};
const phoneBack = () => fireEvent(screen.getByText('A tip'), 'requestClose');

it('reads each tip out, as the focus does not move to it', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  await show();
  expect(announce).toHaveBeenCalledWith('A tip. About one control.');
});

it('takes a tap on the highlighted control as "next"', async () => {
  const { onAction } = await show();
  await fireEvent.press(screen.getByTestId('coach-target', { includeHiddenElements: true }));
  expect(onAction).toHaveBeenCalled();
});

it('goes back with the phone’s Back button when there is somewhere to go', async () => {
  const onBack = jest.fn();
  const { onSkip } = await show({ onBack });
  await phoneBack();
  expect(onBack).toHaveBeenCalled();
  expect(onSkip).not.toHaveBeenCalled();
});

it('closes with the Back button on the first tip', async () => {
  const { onSkip } = await show();
  await phoneBack();
  expect(onSkip).toHaveBeenCalled();
});
