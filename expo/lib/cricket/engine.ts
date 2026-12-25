// Pure cricket scoring engine: a match is a list of events, and every figure on screen is derived by replaying them.
// Undo is removing the last event. No react-native imports, so `bun test` covers it.

export type TeamKey = "a" | "b";
export type Player = { id: string; name: string; sub: boolean };
export type Team = { name: string; color: string; players: Player[] };
export type Teams = { a: Team; b: Team };

export type Config = {
  overs: number;
  playersPerTeam: number;
  wideRuns: number;
  /** 1 = every wide scores `wideRuns`; 3 = only every third wide does. */
  wideEvery: number;
  /** Count wides towards `wideEvery` within each over instead of across the innings. */
  wideCountPerOver: boolean;
  noBallRuns: number;
  freeHit: boolean;
  byes: boolean;
  legByes: boolean;
  lbw: boolean;
  lastManStands: boolean;
  powerplayOvers: number;
};

export const defaultConfig: Config = {
  overs: 10,
  playersPerTeam: 11,
  wideRuns: 1,
  wideEvery: 1,
  wideCountPerOver: false,
  noBallRuns: 1,
  freeHit: true,
  byes: true,
  legByes: true,
  lbw: true,
  lastManStands: false,
  powerplayOvers: 0,
};

export type ExtraKind = "wd" | "nb" | "b" | "lb";
export type WicketKind = "bowled" | "caught" | "lbw" | "runout" | "stumped" | "hitwicket";

export type Toss = { winner: TeamKey; choice: "bat" | "bowl" };

export type MatchEvent =
  | { t: "innings"; batting: TeamKey; striker: string; nonStriker: string | null; bowler: string; toss?: Toss }
  | { t: "ball"; runs: number; extra?: ExtraKind; wicket?: { kind: WicketKind; out: string } }
  | { t: "batter"; id: string }
  | { t: "bowler"; id: string }
  | { t: "swap" }
  /** Corrects a wrongly picked batter: `to` takes over `from`'s place at the crease and the runs scored so far. */
  | { t: "replace"; from: string; to: string }
  | { t: "end" };

export type BatterStat = {
  id: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: { kind: WicketKind; bowler: string | null } | null;
};

export type BowlerStat = {
  id: string;
  balls: number;
  runs: number;
  wickets: number;
  maidens: number;
  wides: number;
  noBalls: number;
};

export type CommentaryKind = "dot" | "run" | "four" | "six" | "wicket" | "extra";
export type CommentaryLine = { over: string; text: string; kind: CommentaryKind; label: string };
/** `runs` are charged to the bowler; `total` is everything the batting side scored in the over. */
export type OverSummary = { no: number; bowler: string; labels: string[]; runs: number; total: number; wickets: number };
export type Partnership = { runs: number; balls: number; batters: string[] };
export type MomentKind = "six" | "wicket" | "milestone" | "haul" | "maiden" | "bigover";
/** A moment worth replaying. `player` is the batter for six, wicket and milestone, and the bowler for the rest. */
export type Moment = { over: string; kind: MomentKind; player: string; bowler: string | null; value: number; how?: WicketKind };
export type FallOfWicket = { wicket: number; score: number; batter: string; over: string };

export type InningsState = {
  batting: TeamKey;
  bowling: TeamKey;
  runs: number;
  wickets: number;
  /** Legal deliveries only. */
  balls: number;
  extras: { wd: number; nb: number; b: number; lb: number };
  batters: Record<string, BatterStat>;
  battingOrder: string[];
  bowlers: Record<string, BowlerStat>;
  bowlingOrder: string[];
  striker: string | null;
  nonStriker: string | null;
  bowler: string | null;
  lastOverBowler: string | null;
  thisOver: string[];
  thisOverBowlerRuns: number;
  thisOverRuns: number;
  thisOverWickets: number;
  /** Wides bowled in the innings, and in the current over. */
  wides: number;
  overWides: number;
  partnerships: Partnership[];
  moments: Moment[];
  overs: OverSummary[];
  fow: FallOfWicket[];
  partnership: { runs: number; balls: number };
  freeHit: boolean;
  needsBatter: boolean;
  needsBowler: boolean;
  closed: boolean;
  commentary: CommentaryLine[];
};

export type Phase = "setup" | "live" | "break" | "done";

export type MatchState = {
  innings: InningsState[];
  phase: Phase;
  target: number | null;
  result: string | null;
  /** Who won the toss and what they chose, when the scorer recorded it. */
  toss: Toss | null;
  /** Number of events that were valid and applied. */
  applied: number;
};

export const wicketLabels: Record<WicketKind, string> = {
  bowled: "Bowled",
  caught: "Caught",
  lbw: "LBW",
  runout: "Run out",
  stumped: "Stumped",
  hitwicket: "Hit wicket",
};

export function other(team: TeamKey): TeamKey {
  return team === "a" ? "b" : "a";
}

/** Overs written the cricket way: 3 overs and 4 balls is "3.4", never a decimal. */
export function oversText(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

/** Runs per over, from legal deliveries. */
export function runRate(runs: number, balls: number): number {
  return balls === 0 ? 0 : (runs / balls) * 6;
}

export function strikeRate(runs: number, balls: number): number {
  return balls === 0 ? 0 : (runs / balls) * 100;
}

export function economy(runs: number, balls: number): number {
  return runRate(runs, balls);
}

export function bowlingStrikeRate(balls: number, wickets: number): number | null {
  return wickets === 0 ? null : balls / wickets;
}

export function fmt(value: number, digits = 2): string {
  return value.toFixed(digits);
}

export function playingXI(team: Team): Player[] {
  return team.players.filter((p) => !p.sub);
}

/** How many batters a side really has: the configured size, capped by the players picked. */
export function sideSize(config: Config, team: Team): number {
  const xi = playingXI(team).length;
  return xi > 0 ? Math.min(config.playersPerTeam, xi) : config.playersPerTeam;
}

export function maxWickets(config: Config, team: Team): number {
  const size = sideSize(config, team);
  return config.lastManStands ? size : Math.max(1, size - 1);
}

export function playerName(teams: Teams, id: string | null): string {
  if (!id) return "";
  for (const key of ["a", "b"] as const) {
    const found = teams[key].players.find((p) => p.id === id);
    if (found) return found.name;
  }
  return "Player";
}

/** The side that bats first after the toss. */
export function battingFirst(toss: Toss): TeamKey {
  return toss.choice === "bat" ? toss.winner : other(toss.winner);
}

export function tossText(teams: Teams, toss: Toss): string {
  return `${teams[toss.winner].name} won the toss and chose to ${toss.choice} first`;
}

/** Why the match cannot start with these teams, or null when it can: both sides field the same number. */
export function startProblem(teams: Teams): string | null {
  const a = playingXI(teams.a).length;
  const b = playingXI(teams.b).length;
  if (a < 2 || b < 2) return "Add at least two players to each team.";
  if (a !== b) return `Both teams need the same number of players. ${teams.a.name} has ${a} and ${teams.b.name} has ${b}.`;
  return null;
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

function inTeam(team: Team, id: string): boolean {
  return team.players.some((p) => p.id === id);
}

/** Which dismissals a delivery allows, given the rules. */
export function allowedWickets(config: Config, extra: ExtraKind | undefined, freeHit: boolean): WicketKind[] {
  if (extra === "nb" || freeHit) return ["runout"];
  if (extra === "wd") return ["stumped", "runout", "hitwicket"];
  if (extra === "b" || extra === "lb") return ["runout"];
  const kinds: WicketKind[] = ["bowled", "caught", "lbw", "runout", "stumped", "hitwicket"];
  return config.lbw ? kinds : kinds.filter((k) => k !== "lbw");
}

function current(state: MatchState): InningsState | null {
  return state.innings[state.innings.length - 1] ?? null;
}

/** Why an event cannot be applied right now, or null when it can. */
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

/** An over this expensive is a highlight. */
const BIG_OVER = 15;
const MILESTONES = [30, 50, 100];
const HAULS = [3, 5];

function ordinal(n: number): string {
  if (n === 1) return "1st";
  if (n === 2) return "2nd";
  if (n === 3) return "3rd";
  return `${n}th`;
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
    if (inn.thisOverRuns >= BIG_OVER) inn.moments.push({ over: `${no - 1}.6`, kind: "bigover", player: bowlerId, bowler: bowlerId, value: inn.thisOverRuns });
    inn.overs.push({ no, bowler: bowlerId, labels: inn.thisOver, runs: inn.thisOverBowlerRuns, total: inn.thisOverRuns, wickets: inn.thisOverWickets });
  }
  inn.thisOver = [];
  inn.thisOverBowlerRuns = 0;
  inn.thisOverRuns = 0;
  inn.thisOverWickets = 0;
  inn.overWides = 0;
  inn.lastOverBowler = bowlerId;
  inn.bowler = null;
  inn.needsBowler = true;
  // Ends change: the non-striker faces the next over. A lone batter stays on strike.
  if (inn.striker && inn.nonStriker) {
    [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
  } else if (!inn.striker && inn.nonStriker) {
    // The striker's end is waiting for a new batter; after the change the survivor faces.
    inn.striker = inn.nonStriker;
    inn.nonStriker = null;
  }
}

function applyBall(state: MatchState, inn: InningsState, event: Extract<MatchEvent, { t: "ball" }>, config: Config, teams: Teams) {
  const strikerId = inn.striker as string;
  const bowlerId = inn.bowler as string;
  const bat = inn.batters[strikerId] as BatterStat;
  const bowl = inn.bowlers[bowlerId] as BowlerStat;
  const legal = event.extra !== "wd" && event.extra !== "nb";
  const wasFreeHit = inn.freeHit;
  const overBefore = `${Math.floor(inn.balls / 6)}.${(inn.balls % 6) + 1}`;
  const pair = [inn.striker, inn.nonStriker].filter((id): id is string => !!id);
  const batBefore = bat.runs;
  let widePenalty = 0;

  let teamRuns = event.runs;
  let bowlerRuns = 0;
  if (event.extra === "wd") {
    // Some local rules only charge a run for every third wide, counted in the over or across the innings.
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
    if (batBefore < mark && bat.runs >= mark) inn.moments.push({ over: overBefore, kind: "milestone", player: strikerId, bowler: bowlerId, value: mark });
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

  // Batters cross on odd runs.
  if (event.runs % 2 === 1 && inn.striker && inn.nonStriker) {
    [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
  }

  const bowlerName = playerName(teams, bowlerId);
  const strikerName = playerName(teams, strikerId);
  let text: string;
  let kind: CommentaryKind;
  if (event.extra === "wd") {
    const every = Math.max(1, config.wideEvery);
    const start = every === 1 ? "wide" : widePenalty > 0 ? `wide, the ${ordinal(every)} one, so ${widePenalty} run${widePenalty === 1 ? "" : "s"}` : "wide, no run for it";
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
    const outStat = inn.batters[outId] as BatterStat;
    const credited = event.wicket.kind !== "runout";
    outStat.out = { kind: event.wicket.kind, bowler: credited ? bowlerId : null };
    if (credited) {
      bowl.wickets += 1;
      if (HAULS.includes(bowl.wickets)) inn.moments.push({ over: overBefore, kind: "haul", player: bowlerId, bowler: bowlerId, value: bowl.wickets });
    }
    inn.wickets += 1;
    inn.thisOverWickets += 1;
    inn.partnerships.push({ ...inn.partnership, batters: pair });
    inn.moments.push({ over: overBefore, kind: "wicket", player: outId, bowler: credited ? bowlerId : null, value: outStat.runs, how: event.wicket.kind });
    inn.fow.push({ wicket: inn.wickets, score: inn.runs, batter: outId, over: oversText(inn.balls) });
    inn.partnership = { runs: 0, balls: 0 };
    if (inn.striker === outId) inn.striker = null;
    else if (inn.nonStriker === outId) inn.nonStriker = null;
    const going = event.wicket.kind === "runout" ? ` going for the ${ordinal(event.runs + 1)} run` : "";
    text = `OUT! ${playerName(teams, outId)} ${wicketLabels[event.wicket.kind].toLowerCase()}${going}${event.runs > 0 || event.extra ? ` (${text})` : ""}`;
    kind = "wicket";
  }
  inn.commentary.push({ over: overBefore, text: `${bowlerName} to ${strikerName}, ${text}`, kind, label: ballLabel(event) });

  // Free hit follows a no-ball and survives a wide.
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
      // Last man stands: the survivor bats on alone and always faces.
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
  const first = state.innings[0] as InningsState;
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

/** Hands a batter's place and figures to the player who is really batting. */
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
  inn.moments = inn.moments.map((m) => (m.kind === "six" || m.kind === "milestone" || m.kind === "wicket" ? { ...m, player: swapId(m.player) } : m));
  const oldName = playerName(teams, from);
  const newName = playerName(teams, to);
  if (oldName !== newName) inn.commentary = inn.commentary.map((line) => ({ ...line, text: line.text.replaceAll(oldName, newName) }));
}

/** Replays the events into the full match state. Events that break the rules are skipped. */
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
        applyBall(state, inn as InningsState, event, config, teams);
        break;
      case "batter": {
        const i = inn as InningsState;
        addBatter(i, event.id);
        if (!i.striker) i.striker = event.id;
        else i.nonStriker = event.id;
        i.needsBatter = false;
        break;
      }
      case "bowler": {
        const i = inn as InningsState;
        addBowler(i, event.id);
        i.bowler = event.id;
        i.needsBowler = false;
        break;
      }
      case "swap": {
        const i = inn as InningsState;
        [i.striker, i.nonStriker] = [i.nonStriker, i.striker];
        break;
      }
      case "replace":
        replaceBatter(inn as InningsState, event.from, event.to, teams);
        break;
      case "end": {
        const i = inn as InningsState;
        i.closed = true;
        i.needsBatter = false;
        i.needsBowler = false;
        break;
      }
    }
    finish(state, config, teams);
  }
  return state;
}

export type ChaseInfo = { target: number; runsNeeded: number; ballsLeft: number; requiredRate: number };

export function chase(state: MatchState, config: Config): ChaseInfo | null {
  const inn = current(state);
  if (!inn || state.innings.length < 2 || state.target === null) return null;
  const ballsLeft = Math.max(0, config.overs * 6 - inn.balls);
  const runsNeeded = Math.max(0, state.target - inn.runs);
  return { target: state.target, runsNeeded, ballsLeft, requiredRate: ballsLeft === 0 ? 0 : (runsNeeded / ballsLeft) * 6 };
}

export type InningsSummary = { team: TeamKey; runs: number; wickets: number; overs: string };
export type MatchSummary = {
  a: { name: string; color: string };
  b: { name: string; color: string };
  innings: InningsSummary[];
  result: string;
  line: string;
};

/** The short form shown on match cards and saved beside the match. */
export function summarize(state: MatchState, config: Config, teams: Teams): MatchSummary {
  const innings = state.innings.map((i) => ({ team: i.batting, runs: i.runs, wickets: i.wickets, overs: oversText(i.balls) }));
  let line = `${config.overs} overs a side`;
  const info = chase(state, config);
  const inn = current(state);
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

export type InningsHighlights = {
  team: TeamKey;
  fours: number;
  sixes: number;
  topScorer: BatterStat | null;
  bestBowler: BowlerStat | null;
  partnership: Partnership | null;
  bestOver: OverSummary | null;
  moments: Moment[];
};

/** The story of each innings: its best batter, bowler, stand and over, and the moments along the way. */
export function highlights(state: MatchState): InningsHighlights[] {
  return state.innings.map((inn) => {
    const batters = inn.battingOrder.map((id) => inn.batters[id]).filter((b): b is BatterStat => !!b);
    const bowlers = inn.bowlingOrder.map((id) => inn.bowlers[id]).filter((b): b is BowlerStat => !!b && b.balls > 0);
    const stands = [...inn.partnerships, { ...inn.partnership, batters: [inn.striker, inn.nonStriker].filter((id): id is string => !!id) }];
    const topScorer = batters.reduce<BatterStat | null>(
      (best, b) => (!best || b.runs > best.runs || (b.runs === best.runs && b.balls < best.balls) ? b : best),
      null,
    );
    const bestBowler = bowlers.reduce<BowlerStat | null>(
      (best, b) => (!best || b.wickets > best.wickets || (b.wickets === best.wickets && b.runs < best.runs) ? b : best),
      null,
    );
    const partnership = stands.reduce<Partnership | null>((best, p) => (p.runs > 0 && (!best || p.runs > best.runs) ? p : best), null);
    const bestOver = inn.overs.reduce<OverSummary | null>((best, o) => (o.total > 0 && (!best || o.total > best.total) ? o : best), null);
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

export const MVP_POINTS = { run: 1, four: 1, six: 2, wicket: 20, maiden: 10 };
export const mvpRule = "1 point a run, 1 more for a four, 2 more for a six, 20 a wicket and 10 a maiden over.";

export type PlayerPoints = {
  id: string;
  team: TeamKey;
  points: number;
  runs: number;
  balls: number;
  wickets: number;
  conceded: number;
  bowled: number;
};

/** Every player's points across the match, best first. */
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

/** The player of the match, once it is over. */
export function mvp(state: MatchState): PlayerPoints | null {
  if (state.phase !== "done") return null;
  const best = playerPoints(state)[0];
  return best && best.points > 0 ? best : null;
}

export function statusOf(state: MatchState): "upcoming" | "live" | "completed" {
  if (state.phase === "setup") return "upcoming";
  if (state.phase === "done") return "completed";
  return "live";
}

/** Batters of the batting side who have not been in yet. */
export function yetToBat(inn: InningsState, config: Config, team: Team): Player[] {
  return playingXI(team).filter((p) => !inn.batters[p.id]);
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/**
 * How the scorer's record compares with the saved one after a save was refused. "same": nothing to send.
 * "ahead": the saved record is the start of ours, so the rest can be sent on top. "diverged": the saved
 * record holds something ours does not, so the saved one wins.
 */
export function compareRecords(ours: readonly MatchEvent[], saved: readonly MatchEvent[]): "same" | "ahead" | "diverged" {
  if (saved.length > ours.length) return "diverged";
  for (let i = 0; i < saved.length; i += 1) {
    if (canonical(saved[i]) !== canonical(ours[i])) return "diverged";
  }
  return saved.length === ours.length ? "same" : "ahead";
}
