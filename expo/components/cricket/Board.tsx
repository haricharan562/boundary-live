import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { FadeOut, ZoomIn } from "react-native-reanimated";

import { RollingNumber } from "@/components/ui/RollingNumber";
import { Text } from "@/components/ui/Text";
import {
  chase,
  economy,
  fmt,
  oversText,
  playerName,
  runRate,
  strikeRate,
  type Config,
  type InningsState,
  type MatchState,
  type Teams,
} from "@/lib/cricket/engine";
import { useReduceMotion } from "@/lib/motion";
import { displayFont, flashColors, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { OverStrip, TeamBadge } from "./parts";

type Props = { state: MatchState; config: Config; teams: Teams };

/** The scoreboard: who is batting, the score, the overs, and what the chase needs. */
export function ScoreBoard({ state, config, teams }: Props) {
  const c = useThemeColors();
  const inn = state.innings[state.innings.length - 1];
  if (!inn) {
    return (
      <View className="flex-row items-center justify-between gap-item">
        <TeamSide name={teams.a.name} color={teams.a.color} />
        <Text className="font-display text-[22px] leading-[28px] text-muted-foreground">VS</Text>
        <TeamSide name={teams.b.name} color={teams.b.color} right />
      </View>
    );
  }
  const team = teams[inn.batting];
  const info = chase(state, config);
  const first = state.innings.length === 2 ? state.innings[0] : undefined;
  const powerplay = config.powerplayOvers > 0 && inn.balls < config.powerplayOvers * 6 && !inn.closed;
  return (
    <View className="gap-item">
      <View className="flex-row items-center gap-stack">
        <TeamBadge name={team.name} color={team.color} size={32} />
        <Text className="flex-1 font-display-semi text-[22px] leading-[28px] text-foreground">{team.name}</Text>
        {powerplay ? (
          <View className="rounded-full bg-gold/15 px-2 py-1">
            <Text className="font-display-semi text-[13px] leading-[16px] tracking-wider text-gold">POWERPLAY</Text>
          </View>
        ) : null}
      </View>
      <View className="flex-row items-end justify-between">
        <View className="flex-row items-end" accessibilityLabel={`${inn.runs} for ${inn.wickets}`}>
          <RollingNumber value={inn.runs} size={72} weight="bold" fontFamily={displayFont} color={c.live} />
          <Text className="pb-[10px] font-display text-[40px] leading-[48px] text-foreground">{`/${inn.wickets}`}</Text>
        </View>
        <View className="items-end pb-[10px]">
          <View className="flex-row items-baseline gap-inline">
            <Text className="font-display text-[28px] leading-[34px] text-foreground">{oversText(inn.balls)}</Text>
            <Text className="text-[13px] text-muted-foreground">{`/ ${config.overs} ov`}</Text>
          </View>
          <Text className="text-[13px] text-muted-foreground">{`Run rate ${fmt(runRate(inn.runs, inn.balls))}`}</Text>
        </View>
      </View>
      {state.phase === "done" && state.result ? (
        <View className="rounded-control bg-gold/15 px-inset py-item">
          <Text className="font-display-semi text-[22px] leading-[28px] text-gold">{state.result}</Text>
        </View>
      ) : info ? (
        <View className="gap-stack">
          <Text className="text-[15px] text-foreground">
            {`Need ${info.runsNeeded} from ${info.ballsLeft} ball${info.ballsLeft === 1 ? "" : "s"} · required rate ${fmt(info.requiredRate)}`}
          </Text>
          <ChaseBar done={inn.runs} target={info.target} />
        </View>
      ) : state.phase === "break" ? (
        <Text className="text-[15px] text-foreground">{`Innings break · ${teams[inn.bowling].name} need ${state.target} to win`}</Text>
      ) : null}
      {first ? (
        <Text className="text-[13px] text-muted-foreground">
          {`${teams[first.batting].name} ${first.runs}/${first.wickets} (${oversText(first.balls)})`}
        </Text>
      ) : null}
    </View>
  );
}

function TeamSide({ name, color, right }: { name: string; color: string; right?: boolean }) {
  return (
    <View className={cn("flex-1 gap-stack", right ? "items-end" : "items-start")}>
      <TeamBadge name={name} color={color} size={56} />
      <Text className={cn("font-display-semi text-[22px] leading-[28px] text-foreground", right && "text-right")}>{name}</Text>
    </View>
  );
}

function ChaseBar({ done, target }: { done: number; target: number }) {
  const share = Math.max(0, Math.min(1, target === 0 ? 0 : done / target));
  return (
    <View className="h-[6px] overflow-hidden rounded-full bg-muted" accessibilityLabel={`${Math.round(share * 100)} percent of the target`}>
      <View style={{ width: `${share * 100}%` }} className="h-[6px] rounded-full bg-live" />
    </View>
  );
}

/** The two batters, the bowler and this over. */
export function Crease({ inn, teams }: { inn: InningsState; teams: Teams }) {
  const batters = [inn.striker, inn.nonStriker].filter((id): id is string => !!id);
  const bowler = inn.bowler ? inn.bowlers[inn.bowler] : undefined;
  return (
    <View className="gap-item">
      <View>
        <HeadRow first="Batter" cols={["R", "B", "4s", "6s", "SR"]} />
        {batters.map((id) => {
          const b = inn.batters[id];
          if (!b) return null;
          return (
            <StatRow
              key={id}
              name={`${playerName(teams, id)}${id === inn.striker ? " *" : ""}`}
              strong={id === inn.striker}
              cols={[b.runs, b.balls, b.fours, b.sixes, fmt(strikeRate(b.runs, b.balls), 1)]}
            />
          );
        })}
        {batters.length === 0 ? <Text className="py-stack text-[15px] text-muted-foreground">Waiting for the next batter</Text> : null}
      </View>
      <View>
        <HeadRow first="Bowler" cols={["O", "M", "R", "W", "Econ"]} />
        {bowler ? (
          <StatRow
            name={playerName(teams, bowler.id)}
            cols={[oversText(bowler.balls), bowler.maidens, bowler.runs, bowler.wickets, fmt(economy(bowler.runs, bowler.balls), 1)]}
          />
        ) : (
          <Text className="py-stack text-[15px] text-muted-foreground">Waiting for the next bowler</Text>
        )}
      </View>
      <View className="gap-stack">
        <View className="flex-row items-center justify-between">
          <Text className="text-[13px] text-muted-foreground">This over</Text>
          <Text className="text-[13px] text-muted-foreground">{`Partnership ${inn.partnership.runs} (${inn.partnership.balls})`}</Text>
        </View>
        <OverStrip labels={inn.thisOver} />
      </View>
    </View>
  );
}

export function HeadRow({ first, cols }: { first: string; cols: string[] }) {
  return (
    <View className="flex-row items-center py-inline">
      <Text className="flex-1 text-[13px] text-muted-foreground">{first}</Text>
      {cols.map((col, i) => (
        <Text key={col} className={cn("text-right text-[13px] text-muted-foreground", i === cols.length - 1 ? "w-[52px]" : "w-[38px]")}>
          {col}
        </Text>
      ))}
    </View>
  );
}

export function StatRow({ name, detail, cols, strong }: { name: string; detail?: string; cols: (string | number)[]; strong?: boolean }) {
  return (
    <View className="min-h-[40px] flex-row items-center border-t-hairline border-border py-stack">
      <View className="flex-1 pr-stack">
        <Text className={cn("text-[15px] text-foreground", strong && "font-semibold")}>{name}</Text>
        {detail ? <Text className="text-[13px] text-muted-foreground">{detail}</Text> : null}
      </View>
      {cols.map((col, i) => (
        <Text
          key={i}
          style={{ fontVariant: ["tabular-nums"] }}
          className={cn(
            "text-right text-[15px]",
            i === 0 ? "font-semibold text-foreground" : "text-muted-foreground",
            i === cols.length - 1 ? "w-[52px]" : "w-[38px]",
          )}
        >
          {String(col)}
        </Text>
      ))}
    </View>
  );
}

/**
 * A short banner at the top for a boundary or a wicket, shown once when it happens while the screen is open.
 * `bright` is for people following the match: bigger, vivid, and on screen longer.
 */
export function EventFlash({ state, bright }: { state: MatchState; bright?: boolean }) {
  const reduce = useReduceMotion();
  const inn = state.innings[state.innings.length - 1];
  const count = state.innings.reduce((sum, i) => sum + i.commentary.length, 0);
  const last = inn?.commentary[inn.commentary.length - 1];
  const seen = useRef<number | null>(null);
  const [flash, setFlash] = useState<{ key: number; kind: "four" | "six" | "wicket"; detail: string } | null>(null);
  const hold = bright ? 2600 : 1600;
  useEffect(() => {
    const before = seen.current;
    seen.current = count;
    // Nothing on first load or after an undo: only for a ball that just arrived.
    if (before === null || count !== before + 1 || !last || (last.kind !== "four" && last.kind !== "six" && last.kind !== "wicket")) {
      // The next ball, or an undo, clears a banner that is still up.
      setFlash(null);
      return;
    }
    setFlash({ key: count, kind: last.kind, detail: last.text });
    const timer = setTimeout(() => setFlash(null), hold);
    return () => clearTimeout(timer);
  }, [count, last, hold]);
  if (!flash) return null;
  const text = flash.kind === "wicket" ? "WICKET" : flash.kind === "six" ? "SIX" : "FOUR";
  const colors = flashColors[flash.kind];
  return (
    <View pointerEvents="none" className="absolute inset-x-0 top-0 items-center px-margin pt-stack" accessibilityLiveRegion="polite">
      <Animated.View
        key={flash.key}
        entering={reduce ? undefined : ZoomIn.springify().damping(14)}
        exiting={FadeOut.duration(200)}
        style={{ backgroundColor: colors.background }}
        className={cn("items-center rounded-card px-group py-stack", bright && "w-full max-w-[640px] py-item")}
      >
        <Text
          style={{ color: colors.text }}
          className={cn("font-display tracking-wider", bright ? "text-[72px] leading-[84px]" : "text-[44px] leading-[52px]")}
        >
          {text}
        </Text>
        {bright ? (
          <Text style={{ color: colors.text }} className="text-center text-[15px] font-semibold">
            {flash.detail}
          </Text>
        ) : null}
      </Animated.View>
    </View>
  );
}
