import { useState } from "react";

import { formatBowlingRule, getBowlerEligibility } from "@/lib/cricket/bowling";
import { playingXI } from "@/lib/cricket/replay";
import {
  battingFirst,
  other,
  type Config,
  type InningsState,
  type MatchEvent,
  type MatchState,
  type Player,
  type TeamKey,
  type Teams,
  type Toss,
} from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

import { BowlingLimitsFields } from "./BowlingLimits";
import { CoinToss, type TossDecision } from "./CoinToss";
import { Chip, RoleBadge, SectionTitle } from "./parts";

function labelWithRole(p: Player): string {
  return p.role ? `${p.name} (${p.role.toUpperCase()})` : p.name;
}

export function PickPlayer({
  title,
  detail,
  players,
  inn,
  config,
  onPick,
}: {
  title: string;
  detail: string;
  players: Player[];
  inn?: InningsState;
  config?: Config;
  onPick: (id: string) => void;
}) {
  const isBowlerPicker = Boolean(inn && config);
  const eligibilities =
    inn && config
      ? players.map((p) => ({
          player: p,
          elig: getBowlerEligibility(config, inn, p.id),
        }))
      : null;

  // Never deadlock: if every bowler is marked unavailable by custom limits, allow picking non-consecutive bowlers.
  const anyAllowed = eligibilities ? eligibilities.some((e) => e.elig.allowed) : true;

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
      <div>
        <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
        <p className="text-[11px] text-muted-foreground">{detail}</p>
        {isBowlerPicker && config ? (
          <p className="mt-1 text-[11px] font-medium text-primary">{formatBowlingRule(config)}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {players.length === 0 ? (
          <p className="text-sm text-muted-foreground">No available players left.</p>
        ) : eligibilities ? (
          eligibilities.map(({ player: p, elig }) => {
            const disabled = anyAllowed
              ? !elig.allowed
              : Boolean(inn?.needsBowler && p.id === inn.lastOverBowler);
            const quotaLabel =
              elig.maxOvers !== null && elig.maxOvers > 0
                ? ` · ${elig.oversBowled}/${elig.maxOvers} ov`
                : elig.oversBowled > 0
                  ? ` · ${elig.oversBowled} ov`
                  : "";
            return (
              <button
                key={p.id}
                type="button"
                disabled={disabled}
                title={elig.reason ?? undefined}
                onClick={() => onPick(p.id)}
                className={cn(
                  "inline-flex min-h-[42px] items-center rounded-xl px-4 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40",
                  "bg-secondary text-foreground hover:bg-muted",
                )}
              >
                <span>{p.name}</span>
                <RoleBadge kind={p.role} />
                {quotaLabel ? (
                  <span className="ml-1.5 text-xs font-normal tabular-nums text-muted-foreground">
                    {quotaLabel}
                  </span>
                ) : null}
              </button>
            );
          })
        ) : (
          players.map((p) => (
            <Chip key={p.id} label={labelWithRole(p)} onClick={() => onPick(p.id)} />
          ))
        )}
      </div>
      {eligibilities && !anyAllowed ? (
        <p className="text-xs text-gold">
          All bowlers hit the configured cap — limits unlocked so the over can be bowled.
        </p>
      ) : null}
    </div>
  );
}

export function StartInnings({
  state,
  config,
  teams,
  onConfigChange,
  onStart,
}: {
  state: MatchState;
  config: Config;
  teams: Teams;
  onConfigChange?: (next: Config) => void;
  onStart: (event: MatchEvent) => void;
}) {
  const first = state.innings[0];
  const isFirst = !first;
  const [tossMode, setTossMode] = useState<"coin" | "manual">("coin");
  const [tossWinner, setTossWinner] = useState<TeamKey>("a");
  const [tossChoice, setTossChoice] = useState<"bat" | "bowl">("bat");
  const [tossDecided, setTossDecided] = useState(false);
  const [tossDecision, setTossDecision] = useState<TossDecision | null>(null);
  const toss: Toss = { winner: tossWinner, choice: tossChoice };

  const batting: TeamKey = isFirst ? battingFirst(toss) : other(first.batting);
  const bowling: TeamKey = other(batting);
  const batters = playingXI(teams[batting]);
  const bowlers = playingXI(teams[bowling]);

  const [striker, setStriker] = useState<string>(batters[0]?.id ?? "");
  const [nonStriker, setNonStriker] = useState<string>(batters[1]?.id ?? "");
  const [bowler, setBowler] = useState<string>(bowlers[0]?.id ?? "");

  const resolvedStriker = batters.some((p) => p.id === striker) ? striker : (batters[0]?.id ?? "");
  const resolvedNonStriker =
    batters.some((p) => p.id === nonStriker && p.id !== resolvedStriker)
      ? nonStriker
      : (batters.find((p) => p.id !== resolvedStriker)?.id ?? "");
  const resolvedBowler = bowlers.some((p) => p.id === bowler) ? bowler : (bowlers[0]?.id ?? "");

  const canStart = Boolean(resolvedStriker && resolvedBowler && resolvedStriker !== resolvedNonStriker);
  const maxTeamPlayers = Math.max(playingXI(teams.a).length, playingXI(teams.b).length, 2);

  return (
    <div className="flex flex-col gap-5 rounded-2xl bg-card p-5 ring-1 ring-border">
      {isFirst && onConfigChange ? (
        <div className="flex flex-col gap-2">
          <SectionTitle className="mb-0">Bowling limits (before toss)</SectionTitle>
          <p className="text-xs text-muted-foreground">
            Example: for an 8-over match with 5 bowlers, set 5 bowlers, max 3 overs, 1 bowler at 3 ov (others max 2 ov).
          </p>
          <BowlingLimitsFields
            config={config}
            maxPlayers={maxTeamPlayers}
            onChange={onConfigChange}
          />
        </div>
      ) : null}

      {isFirst ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <SectionTitle className="mb-0">Toss</SectionTitle>
            <div className="inline-flex rounded-lg bg-secondary p-0.5" role="group" aria-label="Toss mode">
              {(
                [
                  { id: "coin", label: "Coin toss" },
                  { id: "manual", label: "Manual" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setTossMode(m.id);
                    if (m.id === "coin" && !tossDecision) setTossDecided(false);
                  }}
                  aria-pressed={tossMode === m.id}
                  className={cn(
                    "min-h-[30px] rounded-md px-2.5 text-xs font-semibold transition-colors",
                    tossMode === m.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {tossMode === "coin" && (!tossDecided || !tossDecision) ? (
            <CoinToss
              teams={teams}
              onComplete={(nextToss, decision) => {
                setTossWinner(nextToss.winner);
                setTossChoice(nextToss.choice);
                setTossDecision(decision);
                setTossDecided(true);
              }}
            />
          ) : tossMode === "coin" && tossDecision ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 px-4 py-3 ring-1 ring-gold/40">
              <div className="min-w-0">
                <p className="font-display text-xs font-semibold tracking-[0.14em] text-gold uppercase">
                  {`Coin landed ${tossDecision.result === "heads" ? "Heads" : "Tails"}`}
                </p>
                <p className="text-sm font-semibold text-foreground">
                  {`${teams[tossDecision.winner].name} won the toss and chose to ${tossDecision.choice}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {`${teams[tossDecision.caller].name} selected ${tossDecision.call === "heads" ? "Heads" : "Tails"}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTossDecided(false)}
                className="shrink-0 rounded-lg bg-card px-3 py-1.5 text-xs font-semibold text-foreground ring-1 ring-border hover:bg-muted"
              >
                Flip again
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {(["a", "b"] as const).map((k) => (
                  <Chip
                    key={k}
                    label={teams[k].name}
                    selected={tossWinner === k}
                    onClick={() => setTossWinner(k)}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Chip label="Chose to bat" selected={tossChoice === "bat"} onClick={() => setTossChoice("bat")} />
                <Chip label="Chose to bowl" selected={tossChoice === "bowl"} onClick={() => setTossChoice("bowl")} />
              </div>
            </>
          )}
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <SectionTitle className="mb-0">{`${teams[batting].name} · Striker`}</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {batters.map((p) => (
            <Chip
              key={p.id}
              label={labelWithRole(p)}
              selected={resolvedStriker === p.id}
              onClick={() => setStriker(p.id)}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <SectionTitle className="mb-0">{`${teams[batting].name} · Non-striker`}</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {batters
            .filter((p) => p.id !== resolvedStriker)
            .map((p) => (
              <Chip
                key={p.id}
                label={labelWithRole(p)}
                selected={resolvedNonStriker === p.id}
                onClick={() => setNonStriker(p.id)}
              />
            ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <SectionTitle className="mb-0">{`${teams[bowling].name} · Opening bowler`}</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {bowlers.map((p) => (
            <Chip
              key={p.id}
              label={labelWithRole(p)}
              selected={resolvedBowler === p.id}
              onClick={() => setBowler(p.id)}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={!canStart || (isFirst && tossMode === "coin" && !tossDecided)}
        onClick={() =>
          onStart({
            t: "innings",
            batting,
            striker: resolvedStriker,
            nonStriker: resolvedNonStriker || null,
            bowler: resolvedBowler,
            ...(isFirst ? { toss } : {}),
          })
        }
        className="min-h-[44px] rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
      >
        {isFirst
          ? tossMode === "coin" && !tossDecided
            ? "Flip the coin to decide toss"
            : "Start match"
          : "Start second innings"}
      </button>
    </div>
  );
}
