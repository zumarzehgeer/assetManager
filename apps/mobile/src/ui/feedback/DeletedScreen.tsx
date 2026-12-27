import { FileQuestion } from 'lucide-react-native';

import { Screen } from '../primitives/Screen';
import { EmptyState } from './EmptyState';

export interface DeletedScreenProps {
  /** What it was, such as "loan". */
  what: string;
  onBack: () => void;
}

/** In place of a record that has gone: deleted a moment ago, or on another phone. */
export function DeletedScreen({ what, onBack }: DeletedScreenProps) {
  return (
    <Screen>
      <EmptyState
        icon={FileQuestion}
        title={`This ${what} was deleted`}
        actionLabel="Go back"
        onAction={onBack}
      />
    </Screen>
  );
}
