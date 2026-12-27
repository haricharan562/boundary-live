// Pure cricket scoring replay engine and derived stats.
// Ported faithfully from expo/lib/cricket/engine.ts with strict typing and no casts.

import {
  allowedWickets,
  battingFirst,
  inTeam,
  maxWickets,
  other,
  oversText,
  playerName,
  playingXI,
  sideSize,
  startProblem,
  wicketLabels,
  type CommentaryKind,
  type Config,
  type InningsState,
  type MatchEvent,
  type MatchState,
  type Player,
  type TeamKey,
  type Teams,
} from "./types";

const BIG_OVER = 15;
const MILESTONES = [30, 50, 100];
const HAULS = [3, 5];

function ordinal(n: number): string {
  if (n === 1) return "1st";
  if (n === 2) return "2nd";
  if (n === 3) return "3rd";
  return `${n}th`;
}

function newInnings(batting: TeamKey): InningsState {
  return {
    batting,
    bowling: other(batting),
    runs: 0,
    wickets: 0,
    balls: 0,
    extras: { wd: 0, nb: 0, b: 0, lb: 0 },
    batters: {},
    battingOrder: [],
    bowlers: {},
    bowlingOrder: [],
    striker: null,
    nonStriker: null,
    bowler: null,
    lastOverBowler: null,
    thisOver: [],
    thisOverBowlerRuns: 0,
    thisOverRuns: 0,
    thisOverWickets: 0,
    wides: 0,
    overWides: 0,
    partnerships: [],
    moments: [],
    overs: [],
    fow: [],
    partnership: { runs: 0, balls: 0 },
    freeHit: false,
    needsBatter: false,
    needsBowler: false,
    closed: false,
    commentary: [],
  };
}

function addBatter(inn: InningsState, id: string) {
  if (inn.batters[id]) return;
  inn.batters[id] = { id, runs: 0, balls: 0, fours: 0, sixes: 0, out: null };
  inn.battingOrder.push(id);
}

function addBowler(inn: InningsState, id: string) {
  if (inn.bowlers[id]) return;
  inn.bowlers[id] = { id, balls: 0, runs: 0, wickets: 0, maidens: 0, wides: 0, noBalls: 0 };
  inn.bowlingOrder.push(id);
}

function current(state: MatchState): InningsState | null {
  return state.innings[state.innings.length - 1] ?? null;
}

export function whyNot(state: MatchState, event: MatchEvent, config: Config, teams: Teams): string | null {
  const inn = current(state);
  if (event.t === "innings") {
    if (state.phase !== "setup" && state.phase !== "break") return "An innings is already in progress.";
    if (inn && event.batting === inn.batting) return "The other team bats now.";
    if (!inn) {
      const problem = startProblem(teams);
      if (problem) return problem;
      if (event.toss && battingFirst(event.toss) !== event.batting) return "The toss decides who bats first.";
    }
    const bat = teams[event.batting];
    const bowl = teams[other(event.batting)];
    if (!inTeam(bat, event.striker)) return "Pick the striker from the batting team.";
    if (event.nonStriker !== null && !inTeam(bat, event.nonStriker)) return "Pick the non-striker from the batting team.";
    if (event.nonStriker === event.striker) return "Striker and non-striker must be different players.";
    if (!inTeam(bowl, event.bowler)) return "Pick the bowler from the bowling team.";
    return null;
  }
  if (!inn || state.phase !== "live") return "No innings is in progress.";
  switch (event.t) {
    case "end":
      return null;
    case "swap":
      if (!inn.striker || !inn.nonStriker) return "There is only one batter at the crease.";
      return null;
    case "batter":
      if (!inn.needsBatter) return "No new batter is needed.";
      if (!inTeam(teams[inn.batting], event.id)) return "Pick a player from the batting team.";
      if (inn.batters[event.id]) return "That player has already batted.";
      return null;
    case "replace":
      if (event.from !== inn.striker && event.from !== inn.nonStriker) return "Only a batter at the crease can be changed.";
      if (!inTeam(teams[inn.batting], event.to)) return "Pick a player from the batting team.";
      if (inn.batters[event.to]) return "That player has already batted.";
      return null;
    case "bowler":
      if (!inTeam(teams[inn.bowling], event.id)) return "Pick a player from the bowling team.";
      if (inn.needsBowler && event.id === inn.lastOverBowler) return "A bowler cannot bowl two overs in a row.";
      return null;
    case "ball": {
      if (inn.needsBatter) return "Choose the next batter first.";
      if (inn.needsBowler || !inn.bowler) return "Choose the bowler for this over first.";
      if (!inn.striker) return "Choose the next batter first.";
      if (!Number.isInteger(event.runs) || event.runs < 0 || event.runs > 7) return "Runs must be between 0 and 7.";
      if (event.extra === "b" && !config.byes) return "Byes are turned off for this match.";
      if (event.extra === "lb" && !config.legByes) return "Leg-byes are turned off for this match.";
      if ((event.extra === "b" || event.extra === "lb") && event.runs < 1) return "A bye needs at least one run.";
      if (event.wicket) {
        const allowed = allowedWickets(config, event.extra, inn.freeHit);
        if (!allowed.includes(event.wicket.kind)) {
          return inn.freeHit ? "On a free hit a batter can only be run out." : "That dismissal is not possible on this delivery.";
        }
        if (event.wicket.out !== inn.striker && event.wicket.out !== inn.nonStriker) return "That batter is not at the crease.";
        if (event.wicket.kind !== "runout" && event.wicket.out !== inn.striker) return "Only the striker can be out that way.";
      }
      return null;
    }
  }
}

function ballLabel(event: Extract<MatchEvent, { t: "ball" }>): string {
  let label: string;
  switch (event.extra) {
    case "wd":
      label = event.runs > 0 ? `Wd+${event.runs}` : "Wd";
      break;
    case "nb":
      label = event.runs > 0 ? `Nb+${event.runs}` : "Nb";
      break;
    case "b":
      label = `${event.runs}B`;
      break;
    case "lb":
      label = `${event.runs}Lb`;
      break;
    default:
      label = event.runs === 0 ? "•" : String(event.runs);
  }
  if (event.wicket) {
    if (!event.extra && event.runs === 0) return "W";
    return `${label} W`;
  }
  return label;
}

function closeOver(inn: InningsState) {
  const bowlerId = inn.bowler;
  if (bowlerId) {
    const stat = inn.bowlers[bowlerId];
    const no = inn.overs.length + 1;
    if (stat && inn.thisOverBowlerRuns === 0) {
      stat.maidens += 1;
      inn.moments.push({ over: `${no - 1}.6`, kind: "maiden", player: bowlerId, bowler: bowlerId, value: 0 });
    }
    if (inn.thisOverRuns >= BIG_OVER) {
      inn.moments.push({ over: `${no - 1}.6`, kind: "bigover", player: bowlerId, bowler: bowlerId, value: inn.thisOverRuns });
    }
    inn.overs.push({
      no,
      bowler: bowlerId,
      labels: inn.thisOver,
      runs: inn.thisOverBowlerRuns,
      total: inn.thisOverRuns,
      wickets: inn.thisOverWickets,
    });
  }
  inn.thisOver = [];
  inn.thisOverBowlerRuns = 0;
  inn.thisOverRuns = 0;
  inn.thisOverWickets = 0;
  inn.overWides = 0;
  inn.lastOverBowler = bowlerId;
  inn.bowler = null;
  inn.needsBowler = true;
  if (inn.striker && inn.nonStriker) {
    [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
  } else if (!inn.striker && inn.nonStriker) {
    inn.striker = inn.nonStriker;
    inn.nonStriker = null;
  }
}

function applyBall(state: MatchState, inn: InningsState, event: Extract<MatchEvent, { t: "ball" }>, config: Config, teams: Teams) {
  const strikerId = inn.striker;
  const bowlerId = inn.bowler;
  if (!strikerId || !bowlerId) return;
  const bat = inn.batters[strikerId];
  const bowl = inn.bowlers[bowlerId];
  if (!bat || !bowl) return;
  const legal = event.extra !== "wd" && event.extra !== "nb";
  const wasFreeHit = inn.freeHit;
  const overBefore = `${Math.floor(inn.balls / 6)}.${(inn.balls % 6) + 1}`;
  const pair = [inn.striker, inn.nonStriker].filter((id): id is string => Boolean(id));
  const batBefore = bat.runs;
  let widePenalty = 0;

  let teamRuns = event.runs;
  let bowlerRuns = 0;
  if (event.extra === "wd") {
    inn.wides += 1;
    inn.overWides += 1;
    const every = Math.max(1, config.wideEvery);
    const counted = config.wideCountPerOver ? inn.overWides : inn.wides;
    widePenalty = counted % every === 0 ? config.wideRuns : 0;
    teamRuns = widePenalty + event.runs;
    bowlerRuns = teamRuns;
    inn.extras.wd += teamRuns;
    bowl.wides += 1;
  } else if (event.extra === "nb") {
    teamRuns = config.noBallRuns + event.runs;
    bowlerRuns = teamRuns;
    inn.extras.nb += config.noBallRuns;
    bowl.noBalls += 1;
    bat.runs += event.runs;
    bat.balls += 1;
  } else if (event.extra === "b") {
    inn.extras.b += event.runs;
    bat.balls += 1;
  } else if (event.extra === "lb") {
    inn.extras.lb += event.runs;
    bat.balls += 1;
  } else {
    bowlerRuns = event.runs;
    bat.runs += event.runs;
    bat.balls += 1;
  }
  if (!event.extra || event.extra === "nb") {
    if (event.runs === 4) bat.fours += 1;
    if (event.runs === 6) bat.sixes += 1;
  }

  inn.runs += teamRuns;
  bowl.runs += bowlerRuns;
  inn.thisOverBowlerRuns += bowlerRuns;
  inn.thisOverRuns += teamRuns;
  for (const mark of MILESTONES) {
    if (batBefore < mark && bat.runs >= mark) {
      inn.moments.push({ over: overBefore, kind: "milestone", player: strikerId, bowler: bowlerId, value: mark });
    }
  }
  if ((!event.extra || event.extra === "nb") && event.runs === 6) {
    inn.moments.push({ over: overBefore, kind: "six", player: strikerId, bowler: bowlerId, value: 6 });
  }
  inn.partnership.runs += teamRuns;
  if (event.extra !== "wd") inn.partnership.balls += 1;
  if (legal) {
    inn.balls += 1;
    bowl.balls += 1;
  }
  inn.thisOver.push(ballLabel(event));

  if (event.runs % 2 === 1 && inn.striker && inn.nonStriker) {
    [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
  }

  const bowlerName = playerName(teams, bowlerId);
  const strikerName = playerName(teams, strikerId);
  let text: string;
  let kind: CommentaryKind;
  if (event.extra === "wd") {
    const every = Math.max(1, config.wideEvery);
    const start =
      every === 1
        ? "wide"
        : widePenalty > 0
          ? `wide, the ${ordinal(every)} one, so ${widePenalty} run${widePenalty === 1 ? "" : "s"}`
          : "wide, no run for it";
    text = event.runs > 0 ? `${start}, and ${event.runs} more run${event.runs === 1 ? "" : "s"}` : start;
    kind = "extra";
  } else if (event.extra === "nb") {
    text = event.runs > 0 ? `no-ball, ${event.runs} off the bat` : "no-ball";
    kind = event.runs === 4 ? "four" : event.runs === 6 ? "six" : "extra";
  } else if (event.extra === "b") {
    text = `${event.runs} bye${event.runs === 1 ? "" : "s"}`;
    kind = "extra";
  } else if (event.extra === "lb") {
    text = `${event.runs} leg-bye${event.runs === 1 ? "" : "s"}`;
    kind = "extra";
  } else if (event.runs === 0) {
    text = "no run";
    kind = "dot";
  } else if (event.runs === 4) {
    text = "FOUR";
    kind = "four";
  } else if (event.runs === 6) {
    text = "SIX";
    kind = "six";
  } else {
    text = `${event.runs} run${event.runs === 1 ? "" : "s"}`;
    kind = "run";
  }
  if (wasFreeHit) text = `free hit, ${text}`;

  if (event.wicket) {
    const outId = event.wicket.out;
    const outStat = inn.batters[outId];
    if (outStat) {
      const credited = event.wicket.kind !== "runout";
      outStat.out = { kind: event.wicket.kind, bowler: credited ? bowlerId : null };
      if (credited) {
        bowl.wickets += 1;
        if (HAULS.includes(bowl.wickets)) {
          inn.moments.push({ over: overBefore, kind: "haul", player: bowlerId, bowler: bowlerId, value: bowl.wickets });
        }
      }
      inn.wickets += 1;
      inn.thisOverWickets += 1;
      inn.partnerships.push({ ...inn.partnership, batters: pair });
      inn.moments.push({
        over: overBefore,
        kind: "wicket",
        player: outId,
        bowler: credited ? bowlerId : null,
        value: outStat.runs,
        how: event.wicket.kind,
      });
      inn.fow.push({ wicket: inn.wickets, score: inn.runs, batter: outId, over: oversText(inn.balls) });
      inn.partnership = { runs: 0, balls: 0 };
      if (inn.striker === outId) inn.striker = null;
      else if (inn.nonStriker === outId) inn.nonStriker = null;
      const going = event.wicket.kind === "runout" ? ` going for the ${ordinal(event.runs + 1)} run` : "";
      text = `OUT! ${playerName(teams, outId)} ${wicketLabels[event.wicket.kind].toLowerCase()}${going}${event.runs > 0 || event.extra ? ` (${text})` : ""}`;
      kind = "wicket";
    }
  }
  inn.commentary.push({ over: overBefore, text: `${bowlerName} to ${strikerName}, ${text}`, kind, label: ballLabel(event) });

  if (event.extra === "nb") inn.freeHit = config.freeHit;
  else if (legal) inn.freeHit = false;

  const battingTeam = teams[inn.batting];
  const size = sideSize(config, battingTeam);
  const limit = maxWickets(config, battingTeam);
  const allOut = inn.wickets >= limit;
  const oversDone = inn.balls >= config.overs * 6;
  const chased = state.target !== null && inn.runs >= state.target;

  if (event.wicket && !allOut) {
    if (inn.wickets >= size - 1) {
      const survivor = inn.striker ?? inn.nonStriker;
      inn.striker = survivor;
      inn.nonStriker = null;
    } else {
      inn.needsBatter = true;
    }
  }

  if (legal && inn.balls % 6 === 0) closeOver(inn);

  if (allOut || oversDone || chased) {
    inn.closed = true;
    inn.needsBatter = false;
    inn.needsBowler = false;
    inn.freeHit = false;
  }
}

function finish(state: MatchState, config: Config, teams: Teams) {
  const last = current(state);
  if (!last) {
    state.phase = "setup";
    return;
  }
  if (!last.closed) {
    state.phase = "live";
    return;
  }
  if (state.innings.length === 1) {
    state.phase = "break";
    state.target = last.runs + 1;
    return;
  }
  state.phase = "done";
  const first = state.innings[0];
  if (!first) return;
  const firstName = teams[first.batting].name;
  const secondName = teams[last.batting].name;
  if (last.runs > first.runs) {
    const left = maxWickets(config, teams[last.batting]) - last.wickets;
    state.result = `${secondName} won by ${left} wicket${left === 1 ? "" : "s"}`;
  } else if (last.runs < first.runs) {
    const margin = first.runs - last.runs;
    state.result = `${firstName} won by ${margin} run${margin === 1 ? "" : "s"}`;
  } else {
    state.result = "Match tied";
  }
}

function replaceBatter(inn: InningsState, from: string, to: string, teams: Teams) {
  const stat = inn.batters[from];
  if (!stat) return;
  const swapId = (id: string) => (id === from ? to : id);
  delete inn.batters[from];
  inn.batters[to] = { ...stat, id: to };
  inn.battingOrder = inn.battingOrder.map(swapId);
  if (inn.striker === from) inn.striker = to;
  if (inn.nonStriker === from) inn.nonStriker = to;
  inn.partnerships = inn.partnerships.map((p) => ({ ...p, batters: p.batters.map(swapId) }));
  inn.moments = inn.moments.map((m) =>
    m.kind === "six" || m.kind === "milestone" || m.kind === "wicket" ? { ...m, player: swapId(m.player) } : m,
  );
  const oldName = playerName(teams, from);
  const newName = playerName(teams, to);
  if (oldName !== newName) {
    inn.commentary = inn.commentary.map((line) => ({ ...line, text: line.text.replaceAll(oldName, newName) }));
  }
}

export function replay(config: Config, teams: Teams, events: readonly MatchEvent[]): MatchState {
  const state: MatchState = { innings: [], phase: "setup", target: null, result: null, toss: null, applied: 0 };
  for (const event of events) {
    if (whyNot(state, event, config, teams) !== null) continue;
    state.applied += 1;
    const inn = current(state);
    switch (event.t) {
      case "innings": {
        const next = newInnings(event.batting);
        next.striker = event.striker;
        next.nonStriker = event.nonStriker;
        next.bowler = event.bowler;
        addBatter(next, event.striker);
        if (event.nonStriker) addBatter(next, event.nonStriker);
        addBowler(next, event.bowler);
        if (state.innings.length === 0 && event.toss) state.toss = event.toss;
        state.innings.push(next);
        break;
      }
      case "ball":
        if (inn) applyBall(state, inn, event, config, teams);
        break;
      case "batter":
        if (inn) {
          addBatter(inn, event.id);
          if (!inn.striker) inn.striker = event.id;
          else inn.nonStriker = event.id;
          inn.needsBatter = false;
        }
        break;
      case "bowler":
        if (inn) {
          addBowler(inn, event.id);
          inn.bowler = event.id;
          inn.needsBowler = false;
        }
        break;
      case "swap":
        if (inn) {
          [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
        }
        break;
      case "replace":
        if (inn) replaceBatter(inn, event.from, event.to, teams);
        break;
      case "end":
        if (inn) {
          inn.closed = true;
          inn.needsBatter = false;
          inn.needsBowler = false;
        }
        break;
    }
    finish(state, config, teams);
  }
  return state;
}

export function statusOf(state: MatchState): "upcoming" | "live" | "completed" {
  if (state.phase === "setup") return "upcoming";
  if (state.phase === "done") return "completed";
  return "live";
}

export function yetToBat(inn: InningsState, team: { players: Player[] }): Player[] {
  return team.players.filter((p) => !p.sub && !inn.batters[p.id]);
}

export { playingXI };
