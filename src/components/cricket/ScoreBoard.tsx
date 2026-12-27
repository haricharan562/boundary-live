import { useEffect, useRef, useState } from "react";

import { chase } from "@/lib/cricket/analytics";
import {
  economy,
  flashColors,
  fmt,
  oversText,
  playerDisplayName,
  runRate,
  strikeRate,
  type Config,
  type InningsState,
  type MatchState,
  type Teams,
} from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

import { OverStrip, TeamBadge } from "./parts";

export function ScoreBoard({ state, config, teams }: { state: MatchState; config: Config; teams: Teams }) {
  const inn = state.innings[state.innings.length - 1];
  if (!inn) {
    return (
      <div className="flex items-center justify-between gap-4 py-3">
        <TeamSide name={teams.a.name} color={teams.a.color} />
        <span className="font-display text-lg font-bold text-muted-foreground">VS</span>
        <TeamSide name={teams.b.name} color={teams.b.color} right />
      </div>
    );
  }
  const team = teams[inn.batting];
  const info = chase(state, config);
  const first = state.innings.length === 2 ? state.innings[0] : undefined;
  const powerplay = config.powerplayOvers > 0 && inn.balls < config.powerplayOvers * 6 && !inn.closed;
  const share = info ? Math.max(0, Math.min(1, info.target === 0 ? 0 : inn.runs / info.target)) : 0;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <TeamBadge name={team.name} color={team.color} size={28} />
        <span className="flex-1 font-display text-lg font-semibold leading-tight text-foreground">{team.name}</span>
        {powerplay ? (
          <span className="rounded-full bg-gold/15 px-2 py-0.5 font-display text-[11px] font-semibold tracking-wider text-gold">
            POWERPLAY
          </span>
        ) : null}
      </div>

      <div className="flex items-end justify-between gap-4">
        <div className="flex items-end" aria-label={`${inn.runs} for ${inn.wickets}`}>
          <span className="font-display text-5xl font-bold leading-none tabular-nums text-live">{inn.runs}</span>
          <span className="pb-1 font-display text-2xl font-bold leading-none tabular-nums text-foreground">
            /{inn.wickets}
          </span>
        </div>
        <div className="flex flex-col items-end pb-0.5">
          <div className="flex items-baseline gap-1">
            <span className="font-display text-xl font-bold leading-none tabular-nums text-foreground">
              {oversText(inn.balls)}
            </span>
            <span className="text-[11px] text-muted-foreground">/ {config.overs} ov</span>
          </div>
          <span className="mt-0.5 text-[11px] text-muted-foreground">RR {fmt(runRate(inn.runs, inn.balls))}</span>
        </div>
      </div>

      {state.phase === "done" && state.result ? (
        <div className="rounded-xl bg-gold/15 px-3.5 py-2">
          <p className="font-display text-lg font-semibold leading-tight text-gold">{state.result}</p>
        </div>
      ) : info ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs text-foreground">
            Need {info.runsNeeded} from {info.ballsLeft} ball{info.ballsLeft === 1 ? "" : "s"} · RRR{" "}
            {fmt(info.requiredRate)}
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-label={`${Math.round(share * 100)}% of target`}>
            <div className="h-full rounded-full bg-live transition-all duration-300" style={{ width: `${share * 100}%` }} />
          </div>
        </div>
      ) : state.phase === "break" ? (
        <p className="text-xs text-foreground">
          Innings break · {teams[inn.bowling].name} need {state.target} to win
        </p>
      ) : null}

      {first ? (
        <p className="text-[11px] text-muted-foreground">
          {teams[first.batting].name} {first.runs}/{first.wickets} ({oversText(first.balls)})
        </p>
      ) : null}
    </div>
  );
}

function TeamSide({ name, color, right }: { name: string; color: string; right?: boolean }) {
  return (
    <div className={cn("flex flex-1 flex-col gap-1.5", right ? "items-end text-right" : "items-start")}>
      <TeamBadge name={name} color={color} size={44} />
      <span className="font-display text-lg font-semibold leading-tight text-foreground">{name}</span>
    </div>
  );
}

export function HeadRow({ first, cols }: { first: string; cols: string[] }) {
  return (
    <div className="flex items-center py-1">
      <span className="flex-1 text-[11px] text-muted-foreground">{first}</span>
      {cols.map((col, i) => (
        <span
          key={col}
          className={cn("text-right text-[11px] text-muted-foreground", i === cols.length - 1 ? "w-12" : "w-9")}
        >
          {col}
        </span>
      ))}
    </div>
  );
}

export function StatRow({
  name,
  detail,
  cols,
  strong,
}: {
  name: string;
  detail?: string;
  cols: (string | number)[];
  strong?: boolean;
}) {
  return (
    <div className="flex min-h-[36px] items-center border-t border-border py-1.5">
      <div className="flex-1 pr-2">
        <p className={cn("text-xs text-foreground", strong && "font-semibold")}>{name}</p>
        {detail ? <p className="text-[11px] text-muted-foreground">{detail}</p> : null}
      </div>
      {cols.map((col, i) => (
        <span
          key={i}
          className={cn(
            "text-right text-xs tabular-nums",
            i === 0 ? "font-semibold text-foreground" : "text-muted-foreground",
            i === cols.length - 1 ? "w-12" : "w-9",
          )}
        >
          {String(col)}
        </span>
      ))}
    </div>
  );
}

export function Crease({ inn, teams }: { inn: InningsState; teams: Teams }) {
  const batters = [inn.striker, inn.nonStriker].filter((id): id is string => Boolean(id));
  const bowler = inn.bowler ? inn.bowlers[inn.bowler] : undefined;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <HeadRow first="Batter" cols={["R", "B", "4s", "6s", "SR"]} />
        {batters.map((id) => {
          const b = inn.batters[id];
          if (!b) return null;
          return (
            <StatRow
              key={id}
              name={`${playerDisplayName(teams, id)}${id === inn.striker ? " *" : ""}`}
              strong={id === inn.striker}
              cols={[b.runs, b.balls, b.fours, b.sixes, fmt(strikeRate(b.runs, b.balls), 1)]}
            />
          );
        })}
        {batters.length === 0 ? (
          <p className="border-t border-border py-2 text-sm text-muted-foreground">Waiting for the next batter</p>
        ) : null}
      </div>
      <div>
        <HeadRow first="Bowler" cols={["O", "M", "R", "W", "Econ"]} />
        {bowler ? (
          <StatRow
            name={playerDisplayName(teams, bowler.id)}
            cols={[
              oversText(bowler.balls),
              bowler.maidens,
              bowler.runs,
              bowler.wickets,
              fmt(economy(bowler.runs, bowler.balls), 1),
            ]}
          />
        ) : (
          <p className="border-t border-border py-2 text-sm text-muted-foreground">Waiting for the next bowler</p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>This over</span>
          <span>
            Partnership {inn.partnership.runs} ({inn.partnership.balls})
          </span>
        </div>
        <OverStrip labels={inn.thisOver} />
      </div>
    </div>
  );
}

export function EventFlash({ state, bright }: { state: MatchState; bright?: boolean }) {
  const inn = state.innings[state.innings.length - 1];
  const count = state.innings.reduce((sum, i) => sum + i.commentary.length, 0);
  const last = inn?.commentary[inn.commentary.length - 1];
  const seen = useRef<number | null>(null);
  const [flash, setFlash] = useState<{ key: number; kind: "four" | "six" | "wicket"; detail: string } | null>(null);

  useEffect(() => {
    const before = seen.current;
    seen.current = count;
    if (
      before === null ||
      count !== before + 1 ||
      !last ||
      (last.kind !== "four" && last.kind !== "six" && last.kind !== "wicket")
    ) {
      setFlash(null);
      return;
    }
    setFlash({ key: count, kind: last.kind, detail: last.text });
    const timer = window.setTimeout(() => setFlash(null), bright ? 2600 : 2100);
    return () => window.clearTimeout(timer);
  }, [count, last, bright]);

  if (!flash) return null;
  const label = flash.kind === "wicket" ? "WICKET" : flash.kind === "six" ? "SIX" : "FOUR";
  const colors = flashColors[flash.kind];

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-5 z-50 flex justify-center px-4"
      aria-live="polite"
    >
      <div
        key={flash.key}
        style={{ backgroundColor: colors.background, color: colors.text }}
        className={cn(
          "animate-flash-pop flex flex-col items-center rounded-2xl px-8 py-2.5 shadow-xl",
          bright && "w-full max-w-md py-3.5",
        )}
      >
        <span className={cn("font-display font-bold leading-none tracking-wider", bright ? "text-4xl" : "text-3xl")}>
          {label}
        </span>
        {bright ? <span className="mt-1 text-center text-xs font-semibold">{flash.detail}</span> : null}
      </div>
    </div>
  );
}
