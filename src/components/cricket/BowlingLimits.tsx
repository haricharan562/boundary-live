import { Minus, Plus } from "lucide-react";

import { formatBowlingRule, getBowlingLimits, suggestOtherMaxOvers } from "@/lib/cricket/bowling";
import type { Config } from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

function SmallStepper({
  label,
  detail,
  value,
  min,
  max,
  onChange,
  format,
}: {
  label: string;
  detail?: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <div className="flex min-h-[48px] items-center justify-between gap-3 border-b border-border py-2 last:border-b-0">
      <div className="flex-1">
        <p className="text-sm text-foreground">{label}</p>
        {detail ? <p className="text-xs text-muted-foreground">{detail}</p> : null}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Decrease ${label}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-foreground hover:bg-muted disabled:opacity-40"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[40px] text-center font-display text-lg font-semibold tabular-nums text-foreground">
          {format ? format(value) : value}
        </span>
        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Increase ${label}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-foreground hover:bg-muted disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * Configurable bowling quota: how many bowlers can bowl, max overs for top bowler(s),
 * how many bowlers can hit that max, and the cap for the remaining bowlers.
 * Example: 8 overs, 5 bowlers, max 3 overs, 1 bowler at max -> others max 2 overs each.
 */
export function BowlingLimitsFields({
  config,
  maxPlayers,
  onChange,
}: {
  config: Config;
  maxPlayers: number;
  onChange: (next: Config) => void;
}) {
  const lim = getBowlingLimits(config);
  const bowlerMax = Math.max(2, maxPlayers);

  const toggleEnabled = () => {
    if (lim.enabled) {
      onChange({
        ...config,
        bowlerCount: 0,
        maxOversPerBowler: 0,
        topBowlersCount: 0,
        otherMaxOversPerBowler: 0,
      });
      return;
    }
    const count = Math.min(bowlerMax, Math.max(2, Math.min(5, config.overs)));
    const maxOv = Math.max(1, Math.ceil(config.overs / count));
    const topCount = Math.max(1, Math.min(count, config.overs % count || count));
    const otherMax = suggestOtherMaxOvers(config.overs, count, maxOv, topCount);
    onChange({
      ...config,
      bowlerCount: count,
      maxOversPerBowler: maxOv,
      topBowlersCount: topCount,
      otherMaxOversPerBowler: otherMax,
    });
  };

  const setBowlerCount = (bowlerCount: number) => {
    const maxOvers = Math.max(
      Math.ceil(config.overs / bowlerCount),
      Math.min(config.overs, lim.maxOversPerBowler || Math.ceil(config.overs / bowlerCount)),
    );
    const topCount = Math.max(1, Math.min(bowlerCount, lim.topBowlersCount));
    const otherMax = suggestOtherMaxOvers(config.overs, bowlerCount, maxOvers, topCount);
    onChange({
      ...config,
      bowlerCount,
      maxOversPerBowler: maxOvers,
      topBowlersCount: topCount,
      otherMaxOversPerBowler: otherMax,
    });
  };

  const setMaxOvers = (maxOversPerBowler: number) => {
    const topCount = Math.max(1, Math.min(lim.bowlerCount, lim.topBowlersCount));
    const otherMax = suggestOtherMaxOvers(config.overs, lim.bowlerCount, maxOversPerBowler, topCount);
    onChange({
      ...config,
      maxOversPerBowler,
      topBowlersCount: topCount,
      otherMaxOversPerBowler: otherMax,
    });
  };

  const setTopCount = (topBowlersCount: number) => {
    const otherMax = suggestOtherMaxOvers(config.overs, lim.bowlerCount, lim.maxOversPerBowler, topBowlersCount);
    onChange({
      ...config,
      topBowlersCount,
      otherMaxOversPerBowler: otherMax,
    });
  };

  const setOtherMax = (otherMaxOversPerBowler: number) => {
    onChange({
      ...config,
      otherMaxOversPerBowler,
    });
  };

  const capacity =
    lim.topBowlersCount * lim.maxOversPerBowler +
    Math.max(0, lim.bowlerCount - lim.topBowlersCount) * lim.otherMaxOversPerBowler;
  const shortCapacity = lim.enabled && capacity < config.overs;

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-2xl bg-card px-4 py-1 ring-1 ring-border">
        <div className="flex min-h-[48px] items-center justify-between gap-3 border-b border-border py-2 last:border-b-0">
          <div className="flex-1">
            <p className="text-sm text-foreground">Bowler over limits</p>
            <p className="text-xs text-muted-foreground">
              Set how many bowlers and max overs each can bowl
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Bowler over limits"
            aria-checked={lim.enabled}
            onClick={toggleEnabled}
            className={cn(
              "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
              lim.enabled ? "bg-primary" : "bg-muted",
            )}
          >
            <span
              className={cn(
                "inline-block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform",
                lim.enabled ? "translate-x-5.5" : "translate-x-1",
              )}
            />
          </button>
        </div>

        {lim.enabled ? (
          <>
            <SmallStepper
              label="How many bowlers"
              detail={`Out of ${maxPlayers} playing players`}
              value={lim.bowlerCount}
              min={2}
              max={bowlerMax}
              onChange={setBowlerCount}
            />
            <SmallStepper
              label="Max overs per bowler"
              detail={`For a ${config.overs}-over innings`}
              value={lim.maxOversPerBowler}
              min={1}
              max={config.overs}
              onChange={setMaxOvers}
            />
            <SmallStepper
              label={`Bowlers who can bowl ${lim.maxOversPerBowler} ov`}
              detail="Others get the lower limit below"
              value={lim.topBowlersCount}
              min={1}
              max={lim.bowlerCount}
              onChange={setTopCount}
              format={(v) => (v === lim.bowlerCount ? "All" : String(v))}
            />
            {lim.topBowlersCount < lim.bowlerCount ? (
              <SmallStepper
                label="Other bowlers max overs"
                detail={`For the remaining ${lim.bowlerCount - lim.topBowlersCount} bowler${lim.bowlerCount - lim.topBowlersCount === 1 ? "" : "s"}`}
                value={lim.otherMaxOversPerBowler}
                min={1}
                max={lim.maxOversPerBowler}
                onChange={setOtherMax}
              />
            ) : null}
          </>
        ) : null}
      </div>

      {lim.enabled ? (
        <p className={cn("text-xs", shortCapacity ? "text-destructive" : "text-muted-foreground")}>
          {shortCapacity
            ? `Total capacity is ${capacity} overs, less than ${config.overs}. Increase bowlers or max overs.`
            : formatBowlingRule(config)}
        </p>
      ) : null}
    </div>
  );
}
