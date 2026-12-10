import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View, type ScrollViewProps } from 'react-native';

import { useTheme } from '@/theme';

export interface ScreenProps extends ScrollViewProps {
  children: ReactNode;
}

/** Scrollable screen body with the standard background and padding. */
export function Screen({ children, contentContainerStyle, ...rest }: ScreenProps) {
  const { colors, spacing } = useTheme();
  const frame = useRef<ComponentRef<typeof View>>(null);
  // How far down the window this screen starts, below any status bar and title bar.
  // KeyboardAvoidingView needs it, or it falls short by exactly that much.
  const [top, setTop] = useState(0);

  return (
    <View
      ref={frame}
      collapsable={false}
      style={{ flex: 1 }}
      onLayout={() => frame.current?.measureInWindow((_x, y) => setTop(y))}
    >
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={{ flex: 1 }}>
        <ScrollView
          {...rest}
          style={{ flex: 1, backgroundColor: colors.bg }}
          contentContainerStyle={[
            { padding: spacing.lg, paddingBottom: spacing.xxxl * 2, gap: spacing.md },
            contentContainerStyle,
          ]}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
