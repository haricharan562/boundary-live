import { ArrowUpDown, Undo2 } from "lucide-react";
import { useState } from "react";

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
} from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

import { Chip } from "./parts";

const EXTRAS: { kind: ExtraKind; label: string; says: string }[] = [
  { kind: "wd", label: "Wide", says: "a wide" },
  { kind: "nb", label: "No-ball", says: "a no-ball" },
  { kind: "b", label: "Bye", says: "byes" },
  { kind: "lb", label: "Leg-bye", says: "leg-byes" },
];

type Props = {
  inn: InningsState;
  config: Config;
  teams: Teams;
  canUndo: boolean;
  compact?: boolean;
  onBall: (event: MatchEvent) => boolean;
  onUndo: () => void;
  onSwap: () => void;
};

export function ScorePad({ inn, config, teams, canUndo, compact = false, onBall, onUndo, onSwap }: Props) {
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
    setExtra(null);
    setWicket(false);
    setNonStrikerOut(false);
  };

  const hint = wicket
    ? `Tap the runs completed to record the wicket${extraInfo ? ` off ${extraInfo.says}` : ""}`
    : extraInfo
      ? `Tap the runs taken on ${extraInfo.says}${
          extra === "wd" || extra === "nb"
            ? `, on top of the ${extra === "wd" ? config.wideRuns : config.noBallRuns} penalty`
            : ""
        }`
      : null;

  return (
    <div
      className={cn(
        "flex flex-col rounded-2xl bg-card ring-1 ring-border",
        compact ? "gap-2 p-2.5" : "gap-3 p-4",
      )}
    >
      {inn.freeHit ? (
        <span className="self-start rounded-full bg-gold/15 px-2.5 py-0.5 font-display text-xs font-semibold tracking-wider text-gold">
          FREE HIT
        </span>
      ) : null}

      <div className="grid grid-cols-5 gap-1.5">
        {EXTRAS.map((e) => {
          const on = extra === e.kind;
          const disabled = (e.kind === "b" && !config.byes) || (e.kind === "lb" && !config.legByes);
          return (
            <button
              key={e.kind}
              type="button"
              disabled={disabled}
              aria-pressed={on}
              onClick={() => setExtra(on ? null : e.kind)}
              className={cn(
                "min-h-[38px] rounded-xl px-1 text-[11px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40 sm:text-xs",
                on ? "bg-gold text-gold-foreground" : "bg-secondary text-foreground hover:bg-muted",
              )}
            >
              {e.label}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={wicket}
          onClick={() => setWicket(!wicket)}
          className={cn(
            "min-h-[38px] rounded-xl px-1 text-[11px] font-semibold transition-colors sm:text-xs",
            wicket ? "bg-destructive text-destructive-foreground" : "bg-secondary text-destructive hover:bg-muted",
          )}
        >
          Wicket
        </button>
      </div>

      {wicket ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {allowed.map((k) => (
              <Chip key={k} label={wicketLabels[k]} selected={kind === k} onClick={() => setPickedKind(k)} />
            ))}
          </div>
          {kind === "runout" && inn.striker && inn.nonStriker ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">Who is out?</span>
              <Chip
                label={playerName(teams, inn.striker)}
                selected={!nonStrikerOut}
                onClick={() => setNonStrikerOut(false)}
              />
              <Chip
                label={playerName(teams, inn.nonStriker)}
                selected={nonStrikerOut}
                onClick={() => setNonStrikerOut(true)}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}

      <div className={cn("grid grid-cols-4", compact ? "gap-1.5" : "gap-2")}>
        {[0, 1, 2, 3].map((runs) => (
          <button
            key={runs}
            type="button"
            disabled={needsRun && runs === 0}
            aria-label={`${runs} run${runs === 1 ? "" : "s"}`}
            onClick={() => record(runs)}
            className={cn(
              "rounded-xl bg-secondary font-display font-bold leading-none text-foreground transition-colors hover:bg-muted active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40",
              compact ? "min-h-[42px] text-xl" : "min-h-[48px] text-2xl",
            )}
          >
            {runs}
          </button>
        ))}
      </div>

      <div className={cn("grid grid-cols-4", compact ? "gap-1.5" : "gap-2")}>
        {[4, 5, 6].map((runs) => {
          const boundary = runs === 4 || runs === 6;
          return (
            <button
              key={runs}
              type="button"
              aria-label={`${runs} runs`}
              onClick={() => record(runs)}
              className={cn(
                "rounded-xl font-display font-bold leading-none transition-colors active:scale-[0.98]",
                compact ? "min-h-[42px] text-xl" : "min-h-[48px] text-2xl",
                boundary
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-secondary text-foreground hover:bg-muted",
              )}
            >
              {runs}
            </button>
          );
        })}
        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          aria-label="Undo last action"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 rounded-xl bg-secondary text-[11px] font-medium text-foreground transition-colors hover:bg-muted active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40",
            compact ? "min-h-[42px]" : "min-h-[48px]",
          )}
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo
        </button>
      </div>

      <button
        type="button"
        disabled={!inn.striker || !inn.nonStriker}
        onClick={onSwap}
        className={cn(
          "flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-primary transition-colors hover:bg-secondary disabled:pointer-events-none disabled:opacity-40",
          compact ? "min-h-[30px]" : "min-h-[36px]",
        )}
      >
        <ArrowUpDown className="h-3.5 w-3.5" />
        Swap striker and non-striker
      </button>
    </div>
  );
}
