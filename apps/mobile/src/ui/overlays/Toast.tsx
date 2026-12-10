import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReduceMotion, useTheme } from '@/theme';

import { Text } from '../primitives/Text';

export interface ToastOptions {
  message: string;
  /** For example "Undo". */
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastState extends ToastOptions {
  id: number;
}

interface ToastApi {
  show: (options: ToastOptions) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/**
 * Space kept free at the bottom so toasts sit above the tab bar and the + button
 * (tab bar about 56, FAB 60 plus its 16 margin, then 8 of air).
 */
const TAB_BAR_CLEARANCE = 140;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors, radius, spacing, motion } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const fadeIn = reduceMotion ? 0 : motion.normal;
  const fadeOut = reduceMotion ? 0 : motion.fast;
  const [toast, setToast] = useState<ToastState | null>(null);
  // Created once and kept for the provider's lifetime.
  const [opacity] = useState(() => new Animated.Value(0));
  const nextId = useRef(1);
  /** The button stays on screen while the toast fades, so a second tap must do nothing. */
  const actedOn = useRef(0);

  const hide = useCallback(() => {
    Animated.timing(opacity, {
      toValue: 0,
      duration: fadeOut,
      useNativeDriver: true,
    }).start(({ finished }) => {
      // A new toast interrupts the fade; it must not be removed along with the old one.
      if (finished) setToast(null);
    });
  }, [opacity, fadeOut]);

  const show = useCallback((options: ToastOptions) => {
    setToast({ ...options, id: nextId.current++ });
    AccessibilityInfo.announceForAccessibility(options.message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    Animated.timing(opacity, {
      toValue: 1,
      duration: fadeIn,
      useNativeDriver: true,
    }).start();
    const timer = setTimeout(hide, toast.durationMs ?? 4000);
    return () => clearTimeout(timer);
  }, [toast, opacity, hide, fadeIn]);

  const api = useMemo(() => ({ show, hide }), [show, hide]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.container,
            { bottom: insets.bottom + TAB_BAR_CLEARANCE, opacity, paddingHorizontal: spacing.lg },
          ]}
        >
          <View
            accessibilityRole="alert"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              paddingLeft: spacing.lg,
              paddingRight: spacing.sm,
              minHeight: 52,
              borderRadius: radius.card,
              backgroundColor: colors.text,
            }}
          >
            <Text style={{ flex: 1, color: colors.bg }} numberOfLines={2}>
              {toast.message}
            </Text>
            {toast.actionLabel && toast.onAction ? (
              <Pressable
                onPress={() => {
                  if (actedOn.current === toast.id) return;
                  actedOn.current = toast.id;
                  toast.onAction?.();
                  hide();
                }}
                accessibilityRole="button"
                accessibilityLabel={toast.actionLabel}
                hitSlop={8}
                style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.md }}
              >
                <Text variant="label" style={{ color: colors.accentSoft }}>
                  {toast.actionLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
});
