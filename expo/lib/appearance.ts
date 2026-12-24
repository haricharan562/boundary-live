import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorScheme } from "nativewind";

export type Appearance = "system" | "light" | "dark";
const KEY = "cricplay.appearance";

/** Applies the appearance the person picked on the Profile screen; "system" follows the phone. */
export async function restoreAppearance(): Promise<Appearance> {
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);
  if (saved === "light" || saved === "dark") {
    colorScheme.set(saved);
    return saved;
  }
  return "system";
}

export function setAppearance(value: Appearance) {
  colorScheme.set(value);
  AsyncStorage.setItem(KEY, value).catch(() => {});
}
