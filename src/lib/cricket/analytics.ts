// Derived cricket analytics: chase info, match summary, highlights, moments, and MVP points.

import {
  fmt,
  MVP_POINTS,
  other,
  oversText,
  playerName,
  runRate,
  wicketLabels,
  type BatterStat,
  type BowlerStat,
  type ChaseInfo,
  type Config,
  type InningsHighlights,
  type MatchState,
  type MatchSummary,
  type Moment,
  type OverSummary,
  type Partnership,
  type PlayerPoints,
  type TeamKey,
  type Teams,
} from "./types";

export function chase(state: MatchState, config: Config): ChaseInfo | null {
  const inn = state.innings[state.innings.length - 1];
  if (!inn || state.innings.length < 2 || state.target === null) return null;
  const ballsLeft = Math.max(0, config.overs * 6 - inn.balls);
  const runsNeeded = Math.max(0, state.target - inn.runs);
  return {
    target: state.target,
    runsNeeded,
    ballsLeft,
    requiredRate: ballsLeft === 0 ? 0 : (runsNeeded / ballsLeft) * 6,
  };
}

export function summarize(state: MatchState, config: Config, teams: Teams): MatchSummary {
  const innings = state.innings.map((i) => ({
    team: i.batting,
    runs: i.runs,
    wickets: i.wickets,
    overs: oversText(i.balls),
  }));
  let line = `${config.overs} overs a side`;
  const info = chase(state, config);
  const inn = state.innings[state.innings.length - 1];
  if (state.phase === "done" && state.result) line = state.result;
  else if (state.phase === "break" && inn) line = `${teams[other(inn.batting)].name} need ${state.target} to win`;
  else if (info && inn) line = `${teams[inn.batting].name} need ${info.runsNeeded} from ${info.ballsLeft} balls`;
  else if (inn) line = `${teams[inn.batting].name} batting · run rate ${fmt(runRate(inn.runs, inn.balls))}`;
  return {
    a: { name: teams.a.name, color: teams.a.color },
    b: { name: teams.b.name, color: teams.b.color },
    innings,
    result: state.result ?? "",
    line,
  };
}

export function highlights(state: MatchState): InningsHighlights[] {
  return state.innings.map((inn) => {
    const batters = inn.battingOrder.map((id) => inn.batters[id]).filter((b): b is BatterStat => Boolean(b));
    const bowlers = inn.bowlingOrder
      .map((id) => inn.bowlers[id])
      .filter((b): b is BowlerStat => Boolean(b) && b.balls > 0);
    const stands = [
      ...inn.partnerships,
      { ...inn.partnership, batters: [inn.striker, inn.nonStriker].filter((id): id is string => Boolean(id)) },
    ];
    const topScorer = batters.reduce<BatterStat | null>(
      (best, b) => (!best || b.runs > best.runs || (b.runs === best.runs && b.balls < best.balls) ? b : best),
      null,
    );
    const bestBowler = bowlers.reduce<BowlerStat | null>(
      (best, b) => (!best || b.wickets > best.wickets || (b.wickets === best.wickets && b.runs < best.runs) ? b : best),
      null,
    );
    const partnership = stands.reduce<Partnership | null>(
      (best, p) => (p.runs > 0 && (!best || p.runs > best.runs) ? p : best),
      null,
    );
    const bestOver = inn.overs.reduce<OverSummary | null>(
      (best, o) => (o.total > 0 && (!best || o.total > best.total) ? o : best),
      null,
    );
    return {
      team: inn.batting,
      fours: batters.reduce((sum, b) => sum + b.fours, 0),
      sixes: batters.reduce((sum, b) => sum + b.sixes, 0),
      topScorer,
      bestBowler,
      partnership,
      bestOver,
      moments: inn.moments,
    };
  });
}

export function momentText(teams: Teams, m: Moment): string {
  const who = playerName(teams, m.player);
  switch (m.kind) {
    case "six":
      return `${who} hits ${playerName(teams, m.bowler)} for six`;
    case "wicket":
      return `${who} ${wicketLabels[m.how ?? "bowled"].toLowerCase()}${m.bowler ? ` by ${playerName(teams, m.bowler)}` : ""} for ${m.value}`;
    case "milestone":
      return `${who} reaches ${m.value}`;
    case "haul":
      return `${who} takes wicket number ${m.value}`;
    case "maiden":
      return `Maiden over from ${who}`;
    case "bigover":
      return `${m.value} runs off ${who}'s over`;
  }
}

export function playerPoints(state: MatchState): PlayerPoints[] {
  const table = new Map<string, PlayerPoints>();
  const row = (id: string, team: TeamKey) => {
    let found = table.get(id);
    if (!found) {
      found = { id, team, points: 0, runs: 0, balls: 0, wickets: 0, conceded: 0, bowled: 0 };
      table.set(id, found);
    }
    return found;
  };
  for (const inn of state.innings) {
    for (const b of Object.values(inn.batters)) {
      const r = row(b.id, inn.batting);
      r.runs += b.runs;
      r.balls += b.balls;
      r.points += b.runs * MVP_POINTS.run + b.fours * MVP_POINTS.four + b.sixes * MVP_POINTS.six;
    }
    for (const b of Object.values(inn.bowlers)) {
      const r = row(b.id, inn.bowling);
      r.wickets += b.wickets;
      r.conceded += b.runs;
      r.bowled += b.balls;
      r.points += b.wickets * MVP_POINTS.wicket + b.maidens * MVP_POINTS.maiden;
    }
  }
  return [...table.values()].toSorted(
    (x, y) => y.points - x.points || y.wickets - x.wickets || y.runs - x.runs || (x.id < y.id ? -1 : 1),
  );
}

export function mvp(state: MatchState): PlayerPoints | null {
  if (state.phase !== "done") return null;
  const best = playerPoints(state)[0];
  return best && best.points > 0 ? best : null;
}
