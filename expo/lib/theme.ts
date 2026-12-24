import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#f4f6fa",
    foreground: "#0b1220",
    card: "#ffffff",
    cardForeground: "#0b1220",
    primary: "#0f7a46",
    primaryForeground: "#ffffff",
    secondary: "#e8ecf3",
    secondaryForeground: "#0b1220",
    muted: "#dfe4ed",
    mutedForeground: "#525e74",
    destructive: "#c4162a",
    destructiveForeground: "#ffffff",
    border: "#dde2eb",
    input: "#e8ecf3",
    live: "#1a7822",
    gold: "#965800",
    goldForeground: "#ffffff",
  },
  dark: {
    background: "#0a101e",
    foreground: "#f4f7fb",
    card: "#121b2e",
    cardForeground: "#f4f7fb",
    primary: "#2fbf71",
    primaryForeground: "#04140b",
    secondary: "#1a253e",
    secondaryForeground: "#f4f7fb",
    muted: "#232f4c",
    mutedForeground: "#9ca9c0",
    destructive: "#ff6259",
    destructiveForeground: "#1c0504",
    border: "#24304c",
    input: "#1a253e",
    live: "#bef23c",
    gold: "#f5b83d",
    goldForeground: "#1c1200",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};

/** The scoreboard face: figures and titles. Loaded in app/_layout.tsx. */
export const displayFont = "BarlowCondensed_700Bold";
export const displayFontSemi = "BarlowCondensed_600SemiBold";

/** Colours a team can wear. */
export const teamColors = ["#22a559", "#e0a526", "#3b82f6", "#ef4444", "#a855f7", "#14b8a6", "#f97316", "#ec4899"] as const;

/** The boundary and wicket banner: the same vivid colours in both appearances, so it is never missed. */
export const flashColors = {
  four: { background: "#ffc533", text: "#1c1200" },
  six: { background: "#c6ff3d", text: "#0b1a00" },
  wicket: { background: "#ff3b30", text: "#ffffff" },
} as const;
