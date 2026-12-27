import { highlights, momentText } from "@/lib/cricket/analytics";
import { playingXI } from "@/lib/cricket/replay";
import {
  bowlingStrikeRate,
  economy,
  fmt,
  oversText,
  playerDisplayName,
  playerName,
  runRate,
  strikeRate,
  wicketLabels,
  type BatterStat,
  type Config,
  type InningsState,
  type MatchState,
  type Teams,
} from "@/lib/cricket/types";

import { MvpCard } from "./MvpCard";
import { HeadRow, StatRow } from "./ScoreBoard";
import { BallPlate, SectionTitle, TeamBadge } from "./parts";

function howOut(b: BatterStat, teams: Teams, atCrease: boolean): string {
  if (!b.out) return atCrease ? "batting" : "not out";
  if (b.out.kind === "runout") return "run out";
  const bowler = playerName(teams, b.out.bowler);
  if (b.out.kind === "bowled") return `b ${bowler}`;
  if (b.out.kind === "lbw") return `lbw b ${bowler}`;
  if (b.out.kind === "caught") return `c, b ${bowler}`;
  return `${wicketLabels[b.out.kind].toLowerCase()} b ${bowler}`;
}

function InningsCard({
  inn,
  config,
  teams,
  live,
}: {
  inn: InningsState;
  config: Config;
  teams: Teams;
  live: boolean;
}) {
  const team = teams[inn.batting];
  const extras = inn.extras.wd + inn.extras.nb + inn.extras.b + inn.extras.lb;
  const waiting = playingXI(team).filter((p) => !inn.batters[p.id]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <TeamBadge name={team.name} color={team.color} size={28} />
        <h3 className="flex-1 font-display text-lg font-semibold text-foreground">{team.name}</h3>
        <span className="font-display text-xl font-bold tabular-nums text-live">
          {inn.runs}/{inn.wickets}
        </span>
        <span className="text-[11px] text-muted-foreground">({oversText(inn.balls)})</span>
      </div>

      <div className="rounded-2xl bg-card px-3.5 py-1.5 ring-1 ring-border">
        <HeadRow first="Batting" cols={["R", "B", "4s", "6s", "SR"]} />
        {inn.battingOrder.map((id) => {
          const b = inn.batters[id];
          if (!b) return null;
          const atCrease = live && !inn.closed && (id === inn.striker || id === inn.nonStriker);
          return (
            <StatRow
              key={id}
              name={playerDisplayName(teams, id)}
              detail={howOut(b, teams, atCrease)}
              strong={!b.out}
              cols={[b.runs, b.balls, b.fours, b.sixes, fmt(strikeRate(b.runs, b.balls), 1)]}
            />
          );
        })}
        <div className="border-t border-border py-2 text-xs">
          <p className="text-foreground">
            Extras {extras}{" "}
            <span className="text-[11px] text-muted-foreground">
              (wd {inn.extras.wd}, nb {inn.extras.nb}, b {inn.extras.b}, lb {inn.extras.lb})
            </span>
          </p>
          <p className="mt-0.5 font-semibold text-foreground">
            Total {inn.runs}/{inn.wickets} in {oversText(inn.balls)} ov · RR{" "}
            {fmt(runRate(inn.runs, inn.balls))}
          </p>
        </div>
        {waiting.length > 0 && !inn.closed ? (
          <p className="pb-1.5 text-[11px] text-muted-foreground">
            Yet to bat: {waiting.map((p) => p.name).join(", ")}
          </p>
        ) : null}
      </div>

      <div className="rounded-2xl bg-card px-4 py-2 ring-1 ring-border">
        <HeadRow first="Bowling" cols={["O", "M", "R", "W", "Econ"]} />
        {inn.bowlingOrder.map((id) => {
          const b = inn.bowlers[id];
          if (!b) return null;
          const sr = bowlingStrikeRate(b.balls, b.wickets);
          return (
            <StatRow
              key={id}
              name={playerDisplayName(teams, id)}
              detail={sr === null ? undefined : `Strike rate ${fmt(sr, 1)}`}
              cols={[oversText(b.balls), b.maidens, b.runs, b.wickets, fmt(economy(b.runs, b.balls), 1)]}
            />
          );
        })}
      </div>

      {inn.fow.length > 0 ? (
        <div className="rounded-2xl bg-card px-4 py-3 ring-1 ring-border">
          <p className="mb-2 text-xs text-muted-foreground">Fall of wickets</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {inn.fow.map((f) => (
              <span key={f.wicket} className="text-foreground tabular-nums">
                {f.score}/{f.wicket}{" "}
                <span className="text-xs text-muted-foreground">
                  {playerName(teams, f.batter)}, {f.over} ov
                </span>
              </span>
            ))}
          </div>
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">{config.overs} overs a side</p>
    </div>
  );
}

export function Scorecard({ state, config, teams }: { state: MatchState; config: Config; teams: Teams }) {
  return (
    <div className="flex flex-col gap-8">
      {state.innings.map((inn, i) => (
        <InningsCard
          key={i}
          inn={inn}
          config={config}
          teams={teams}
          live={state.phase === "live" && i === state.innings.length - 1}
        />
      ))}
    </div>
  );
}

export function CommentaryList({ state }: { state: MatchState }) {
  const items = state.innings
    .flatMap((inn, i) =>
      inn.commentary.map((line, n) => ({
        key: `${i}-${n}`,
        over: line.over,
        label: line.label,
        text: line.text,
      })),
    )
    .toReversed();

  if (items.length === 0) {
    return <p className="text-xs text-muted-foreground">Commentary starts with the first ball.</p>;
  }

  return (
    <div className="rounded-2xl bg-card px-3.5 ring-1 ring-border">
      {items.map((item) => (
        <div
          key={item.key}
          className="flex items-center gap-2.5 border-b border-border py-2.5 last:border-b-0"
        >
          <span className="w-8 shrink-0 font-display text-sm font-semibold tabular-nums text-muted-foreground">
            {item.over}
          </span>
          <BallPlate label={item.label} size={28} />
          <p className="flex-1 text-xs text-foreground">{item.text}</p>
        </div>
      ))}
    </div>
  );
}

export function RecentOvers({ inn, teams }: { inn: InningsState; teams: Teams }) {
  const overs = inn.overs.slice(-3).toReversed();
  if (overs.length === 0) return null;
  return (
    <div>
      <SectionTitle>Recent overs</SectionTitle>
      <div className="flex flex-col gap-3">
        {overs.map((over) => (
          <div key={over.no} className="flex flex-col gap-2">
            <span className="text-xs text-muted-foreground">
              Over {over.no} · {playerName(teams, over.bowler)} · {over.runs} run{over.runs === 1 ? "" : "s"}
            </span>
            <div className="flex flex-wrap gap-2">
              {over.labels.map((label, i) => (
                <BallPlate key={i} label={label} size={32} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SummaryCard({ title, lines }: { title: string; lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <div>
      <SectionTitle>{title}</SectionTitle>
      <div className="flex flex-col gap-1.5 rounded-2xl bg-card p-3.5 ring-1 ring-border">
        {lines.map((line, i) => (
          <p key={i} className="text-xs text-foreground">
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}

export function OverSummaries({ state, teams }: { state: MatchState; teams: Teams }) {
  if (state.innings.length === 0) return null;
  return (
    <div className="flex flex-col gap-4">
      {(["a", "b"] as const).map((key) => {
        const inn = state.innings.find((i) => i.batting === key);
        let runs = 0;
        let wickets = 0;
        const lines = (inn?.overs ?? []).map((o) => {
          runs += o.total;
          wickets += o.wickets;
          return `Over ${o.no} · ${playerName(teams, o.bowler)}: ${o.labels.join(" ")} = ${o.total} · Score ${runs}/${wickets}`;
        });
        if (inn && inn.thisOver.length > 0) {
          lines.push(
            `Over ${inn.overs.length + 1} (in progress): ${inn.thisOver.join(" ")} = ${inn.thisOverRuns} · Score ${inn.runs}/${inn.wickets}`,
          );
        }
        if (lines.length === 0) lines.push(inn ? "No balls bowled yet" : "Yet to bat");
        return <SummaryCard key={key} title={`${teams[key].name} · Over history`} lines={lines} />;
      })}
    </div>
  );
}

export function Highlights({
  state,
  teams,
  hideMvp = false,
}: {
  state: MatchState;
  teams: Teams;
  hideMvp?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      {!hideMvp ? <MvpCard state={state} teams={teams} /> : null}
      {highlights(state).map((h, i) => (
        <SummaryCard
          key={i}
          title={`${teams[h.team].name} highlights`}
          lines={[
            `${h.fours} fours, ${h.sixes} sixes`,
            ...(h.topScorer
              ? [`Top scorer: ${playerName(teams, h.topScorer.id)} ${h.topScorer.runs} (${h.topScorer.balls})`]
              : []),
            ...(h.bestBowler
              ? [`Best bowler: ${playerName(teams, h.bestBowler.id)} ${h.bestBowler.wickets}/${h.bestBowler.runs}`]
              : []),
            ...h.moments.map((m) => `${m.over}  ${momentText(teams, m)}`),
          ]}
        />
      ))}
    </div>
  );
}
