import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import {
  allowedWickets,
  playerName,
  wicketLabels,
  type Config,
  type ExtraKind,
  type InningsState,
  type MatchEvent,
  type Teams,
  type WicketKind,
} from "@/lib/cricket/engine";
import { impact, tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Chip } from "./parts";

const EXTRAS: { kind: ExtraKind; label: string; says: string }[] = [
  { kind: "wd", label: "Wide", says: "a wide" },
  { kind: "nb", label: "No-ball", says: "a no-ball" },
  { kind: "b", label: "Bye", says: "byes" },
  { kind: "lb", label: "Leg-bye", says: "leg-byes" },
];

function ModKey({ label, on, danger, disabled, onPress }: { label: string; on: boolean; danger?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "min-h-[44px] flex-1 items-center justify-center rounded-control px-1",
        on ? (danger ? "bg-destructive" : "bg-gold") : "bg-secondary active:bg-muted",
        disabled && "opacity-40",
      )}
    >
      <Text
        numberOfLines={1}
        className={cn(
          "text-[13px] font-semibold",
          on ? (danger ? "text-destructive-foreground" : "text-gold-foreground") : danger ? "text-destructive" : "text-foreground",
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function RunKey({ runs, disabled, onPress }: { runs: number; disabled: boolean; onPress: () => void }) {
  const boundary = runs === 4 || runs === 6;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${runs} run${runs === 1 ? "" : "s"}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "min-h-[56px] flex-1 items-center justify-center rounded-control",
        boundary ? "bg-primary active:bg-primary/80" : "bg-secondary active:bg-muted",
        disabled && "opacity-40",
      )}
    >
      <Text className={cn("font-display text-[28px] leading-[34px]", boundary ? "text-primary-foreground" : "text-foreground")}>{runs}</Text>
    </Pressable>
  );
}

type Props = {
  inn: InningsState;
  config: Config;
  teams: Teams;
  canUndo: boolean;
  onBall: (event: MatchEvent) => boolean;
  onUndo: () => void;
  onSwap: () => void;
};

/** The scorer's keys: pick what kind of ball it was, then tap the runs to record it. */
export function ScorePad({ inn, config, teams, canUndo, onBall, onUndo, onSwap }: Props) {
  const c = useThemeColors();
  const [extra, setExtra] = useState<ExtraKind | null>(null);
  const [wicket, setWicket] = useState(false);
  const [pickedKind, setPickedKind] = useState<WicketKind>("bowled");
  const [nonStrikerOut, setNonStrikerOut] = useState(false);

  const allowed = allowedWickets(config, extra ?? undefined, inn.freeHit);
  const kind = allowed.includes(pickedKind) ? pickedKind : (allowed[0] ?? "runout");
  const outId = kind === "runout" && nonStrikerOut && inn.nonStriker ? inn.nonStriker : inn.striker;
  const extraInfo = EXTRAS.find((e) => e.kind === extra);
  const needsRun = extra === "b" || extra === "lb";

  const record = (runs: number) => {
    const event: MatchEvent = {
      t: "ball",
      runs,
      ...(extra ? { extra } : {}),
      ...(wicket && outId ? { wicket: { kind, out: outId } } : {}),
    };
    if (!onBall(event)) return;
    if (wicket) impact();
    else tick();
    setExtra(null);
    setWicket(false);
    setNonStrikerOut(false);
  };

  const hint = wicket
    ? `Tap the runs completed to record the wicket${extraInfo ? ` off ${extraInfo.says}` : ""}`
    : extraInfo
      ? `Tap the runs taken on ${extraInfo.says}${extra === "wd" || extra === "nb" ? `, on top of the ${extra === "wd" ? config.wideRuns : config.noBallRuns} penalty` : ""}`
      : null;

  return (
    <View className="gap-stack">
      {inn.freeHit ? (
        <View className="self-start rounded-full bg-gold/15 px-3 py-1">
          <Text className="font-display-semi text-[15px] leading-[20px] tracking-wider text-gold">FREE HIT</Text>
        </View>
      ) : null}
      <View className="flex-row gap-stack">
        {EXTRAS.map((e) => (
          <ModKey
            key={e.kind}
            label={e.label}
            on={extra === e.kind}
            disabled={(e.kind === "b" && !config.byes) || (e.kind === "lb" && !config.legByes)}
            onPress={() => setExtra(extra === e.kind ? null : e.kind)}
          />
        ))}
        <ModKey label="Wicket" danger on={wicket} onPress={() => setWicket(!wicket)} />
      </View>
      {wicket ? (
        <View className="gap-stack">
          <View className="flex-row flex-wrap gap-stack">
            {allowed.map((k) => (
              <Chip key={k} label={wicketLabels[k]} selected={kind === k} onPress={() => setPickedKind(k)} />
            ))}
          </View>
          {kind === "runout" && inn.striker && inn.nonStriker ? (
            <View className="flex-row flex-wrap items-center gap-stack">
              <Text className="text-[13px] text-muted-foreground">Who is out?</Text>
              <Chip label={playerName(teams, inn.striker)} selected={!nonStrikerOut} onPress={() => setNonStrikerOut(false)} />
              <Chip label={playerName(teams, inn.nonStriker)} selected={nonStrikerOut} onPress={() => setNonStrikerOut(true)} />
            </View>
          ) : null}
        </View>
      ) : null}
      {hint ? <Text className="text-[13px] text-muted-foreground">{hint}</Text> : null}
      <View className="flex-row gap-stack">
        {[0, 1, 2, 3].map((runs) => (
          <RunKey key={runs} runs={runs} disabled={needsRun && runs === 0} onPress={() => record(runs)} />
        ))}
      </View>
      <View className="flex-row gap-stack">
        {[4, 5, 6].map((runs) => (
          <RunKey key={runs} runs={runs} disabled={false} onPress={() => record(runs)} />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Undo last action"
          accessibilityState={{ disabled: !canUndo }}
          disabled={!canUndo}
          onPress={onUndo}
          className={cn("min-h-[56px] flex-1 items-center justify-center rounded-control bg-secondary active:bg-muted", !canUndo && "opacity-40")}
        >
          <SymbolView {...symbolProps("arrow.uturn.backward")} size={22} tintColor={c.foreground} />
          <Text className="text-[13px] text-foreground">Undo</Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={!inn.striker || !inn.nonStriker}
        onPress={onSwap}
        className={cn("min-h-[44px] flex-row items-center justify-center gap-stack rounded-control active:bg-secondary", (!inn.striker || !inn.nonStriker) && "opacity-40")}
      >
        <SymbolView {...symbolProps("arrow.up.arrow.down")} size={18} tintColor={c.primary} />
        <Text className="text-[15px] font-semibold text-primary">Swap striker and non-striker</Text>
      </Pressable>
    </View>
  );
}
