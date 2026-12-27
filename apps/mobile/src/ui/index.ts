/**
 * The design system's public API. Screens and features import from '@/ui' only,
 * never from a file inside it (enforced by ESLint).
 */

// Primitives: text and layout.
export * from './primitives/Card';
export * from './primitives/Screen';
export * from './primitives/SectionHeader';
export * from './primitives/Text';

// Controls: things you tap or type into.
export * from './controls/Button';
export * from './controls/CategoryGrid';
export * from './controls/Chip';
export * from './controls/DateField';
export * from './controls/Fab';
export * from './controls/IconButton';
export * from './controls/MonthField';
export * from './controls/MonthSwitcher';
export * from './controls/SegmentedControl';
export * from './controls/SwipeRow';
export * from './controls/Switch';
export * from './controls/AmountField';
export * from './controls/TextField';

// Money: showing and entering amounts.
export {
  AmountKeypad,
  displayAmount,
  spokenAmount,
  type AmountKeypadProps,
} from './money/AmountKeypad';
export * from './money/AmountForm';
export { keypadText } from './money/keypad';
export * from './money/LedgerRow';
export * from './money/Money';

// Display: rows, tiles and status.
export * from './display/Badge';
export * from './display/BarCompare';
export * from './display/Highlight';
export * from './display/ListRow';
export * from './display/ProgressBar';
export * from './display/StatTile';

// Overlays: sheets, dialogs and toasts.
export * from './overlays/CoachMark';
export * from './overlays/ConfirmDialog';
export * from './overlays/Sheet';
export * from './overlays/Toast';

// Feedback: empty and error states.
export * from './feedback/DeletedScreen';
export * from './feedback/EmptyState';
export * from './feedback/ErrorScreen';
export * from './feedback/Loading';
export * from './feedback/useAction';
