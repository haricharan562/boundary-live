import { useEffect, useSyncExternalStore } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useReduceMotion } from "@/lib/motion";

export type NoticeOptions = { message: string; action?: { label: string; onPress: () => void }; duration?: number };
type Item = NoticeOptions & { id: number };

let current: Item | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

function publish(next: Item | null) {
  current = next;
  for (const notify of listeners) notify();
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}
const read = () => current;

const notice = {
  /** Shows one short message at the top of the screen; a newer one replaces it. */
  show(options: NoticeOptions) {
    publish({ ...options, id: nextId++ });
  },
  dismiss() {
    publish(null);
  },
};

export function useNotice() {
  return notice;
}

/** Mounted once in the root layout, above every screen. */
export function NoticeHost() {
  const item = useSyncExternalStore(subscribe, read, read);
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  useEffect(() => {
    if (!item) return;
    const timer = setTimeout(() => {
      if (current?.id === item.id) publish(null);
    }, item.duration ?? (item.action ? 6000 : 3500));
    return () => clearTimeout(timer);
  }, [item]);
  if (!item) return null;
  return (
    <View pointerEvents="box-none" className="absolute inset-x-0 top-0 items-center px-margin" style={{ paddingTop: insets.top + 8 }}>
      <Animated.View
        key={item.id}
        entering={reduce ? undefined : FadeInUp.duration(220)}
        exiting={reduce ? undefined : FadeOutUp.duration(160)}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        className="min-h-[48px] w-full max-w-[640px] flex-row items-center gap-item rounded-card bg-foreground px-inset py-stack"
      >
        <Text className="flex-1 text-[15px] font-semibold text-background">{item.message}</Text>
        {item.action ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              item.action?.onPress();
              publish(null);
            }}
            className="min-h-[44px] min-w-[44px] items-center justify-center px-2 active:opacity-60"
          >
            <Text className="text-[15px] font-bold text-background underline">{item.action.label}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}
