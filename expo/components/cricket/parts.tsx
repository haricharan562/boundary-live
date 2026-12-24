import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import type { SFSymbol } from "expo-symbols";
import { useEffect } from "react";
import { Pressable, View, type PressableProps } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { Text } from "@/components/ui/Text";
import { initials } from "@/lib/data";
import { useReduceMotion } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** A team's mark: its colour and initials, the same wherever the team appears. */
export function TeamBadge({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return (
    <View
      accessible={false}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: `${color}33`, borderColor: color, borderWidth: 1.5 }}
      className="items-center justify-center"
    >
      <Text className="font-display text-foreground" style={{ fontSize: size * 0.42, lineHeight: size * 0.56 }}>
        {initials(name)}
      </Text>
    </View>
  );
}

export function Avatar({ uri, name, size = 40 }: { uri: string | null; name: string; size?: number }) {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
        transition={200}
        accessibilityLabel={name}
      />
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2 }} className="items-center justify-center bg-primary/20">
      <Text className="font-display text-primary" style={{ fontSize: size * 0.42, lineHeight: size * 0.56 }}>
        {initials(name || "You")}
      </Text>
    </View>
  );
}

/** One delivery on the over strip. */
export function BallPlate({ label, size = 36 }: { label: string; size?: number }) {
  const wicket = /W$/.test(label) && label !== "Wd";
  const six = label === "6";
  const four = label === "4";
  const extra = !wicket && /[A-Za-z]/.test(label);
  return (
    <View
      style={{ minWidth: size, height: size, borderRadius: size / 2, paddingHorizontal: label.length > 2 ? 8 : 0 }}
      className={cn(
        "items-center justify-center",
        wicket ? "bg-destructive" : six ? "bg-live/20" : four ? "bg-gold/20" : extra ? "bg-muted" : "bg-secondary",
      )}
      accessibilityLabel={wicket ? "Wicket" : label === "•" ? "Dot ball" : label}
    >
      <Text
        className={cn(
          "font-display text-[17px] leading-[22px]",
          wicket ? "text-destructive-foreground" : six ? "text-live" : four ? "text-gold" : "text-foreground",
        )}
      >
        {label}
      </Text>
    </View>
  );
}

/** The signature: this over as a row of plates, the empty ones still to be bowled. */
export function OverStrip({ labels, size = 36 }: { labels: string[]; size?: number }) {
  const legal = labels.filter((l) => !/^(Wd|Nb)/.test(l)).length;
  const empty = Math.max(0, 6 - legal);
  return (
    <View className="flex-row flex-wrap items-center gap-stack">
      {labels.map((label, i) => (
        <BallPlate key={`${i}-${label}`} label={label} size={size} />
      ))}
      {Array.from({ length: empty }, (_, i) => (
        <View
          key={`e${i}`}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          className="border-hairline border-muted-foreground/40"
        />
      ))}
    </View>
  );
}

export function LiveDot() {
  const reduce = useReduceMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    o.value = withRepeat(withTiming(0.25, { duration: 800 }), -1, true);
  }, [o, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4 }, style]} className="bg-live" />;
}

export function StatusPill({ status }: { status: string }) {
  if (status === "live") {
    return (
      <View className="flex-row items-center gap-inline rounded-full bg-live/15 px-2 py-1">
        <LiveDot />
        <Text className="font-display-semi text-[13px] leading-[16px] tracking-wider text-live">LIVE</Text>
      </View>
    );
  }
  const done = status === "completed";
  return (
    <View className={cn("rounded-full px-2 py-1", done ? "bg-gold/15" : "bg-secondary")}>
      <Text className={cn("font-display-semi text-[13px] leading-[16px] tracking-wider", done ? "text-gold" : "text-muted-foreground")}>
        {done ? "RESULT" : "UPCOMING"}
      </Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  disabled,
  className,
  ...props
}: PressableProps & { label: string; selected?: boolean; className?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      className={cn(
        "min-h-[44px] min-w-[44px] items-center justify-center rounded-control px-4",
        selected ? "bg-primary" : "bg-secondary active:bg-muted",
        disabled && "opacity-40",
        className,
      )}
      {...props}
    >
      <Text className={cn("text-[15px] font-semibold", selected ? "text-primary-foreground" : "text-foreground")}>{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="mb-item font-display-semi text-[15px] leading-[20px] tracking-widest text-muted-foreground">
      {children.toUpperCase()}
    </Text>
  );
}

/** A tappable row that leads somewhere, inside a card. */
export function LinkRow({
  icon,
  title,
  detail,
  onPress,
  last,
}: {
  icon: SFSymbol;
  title: string;
  detail?: string;
  onPress: () => void;
  last?: boolean;
}) {
  const c = useThemeColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="min-h-[56px] flex-row items-center gap-item px-inset active:bg-secondary">
      <SymbolView {...symbolProps(icon)} size={22} tintColor={c.primary} />
      <View className={cn("min-h-[56px] flex-1 flex-row items-center gap-item py-stack", !last && "border-b-hairline border-border")}>
        <View className="flex-1">
          <Text className="text-[17px] text-foreground">{title}</Text>
          {detail ? <Text className="text-[13px] text-muted-foreground">{detail}</Text> : null}
        </View>
        <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />
      </View>
    </Pressable>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <View className={cn("rounded-control bg-muted", className)} />;
}

export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View className="items-center gap-item px-margin py-group">
      <Text className="text-center text-[15px] text-muted-foreground">{`Couldn't load ${what}. Check your connection.`}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} className="min-h-[44px] items-center justify-center rounded-control bg-secondary px-4 active:bg-muted">
        <Text className="text-[15px] font-semibold text-foreground">Retry</Text>
      </Pressable>
    </View>
  );
}
