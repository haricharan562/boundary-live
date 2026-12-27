// Shared cricket scoring types, defaults, and pure helper calculations.
// Ported faithfully from expo/lib/cricket/engine.ts.

export type TeamKey = "a" | "b";
export type PlayerRole = "c" | "vc";
export type Player = { id: string; name: string; sub: boolean; role?: PlayerRole };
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
  /** 0 = no custom bowling limit; otherwise max distinct bowlers allowed. */
  bowlerCount?: number;
  /** Max overs the top bowler(s) can bowl when custom limits are enabled. */
  maxOversPerBowler?: number;
  /** How many bowlers are allowed to bowl `maxOversPerBowler`. */
  topBowlersCount?: number;
  /** Max overs remaining bowlers can bowl when `topBowlersCount < bowlerCount`. */
  otherMaxOversPerBowler?: number;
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
  bowlerCount: 0,
  maxOversPerBowler: 0,
  topBowlersCount: 0,
  otherMaxOversPerBowler: 0,
};

export type ExtraKind = "wd" | "nb" | "b" | "lb";
export type WicketKind = "bowled" | "caught" | "lbw" | "runout" | "stumped" | "hitwicket";

export type Toss = { winner: TeamKey; choice: "bat" | "bowl" };

export type MatchEvent = (
  | { t: "innings"; batting: TeamKey; striker: string; nonStriker: string | null; bowler: string; toss?: Toss }
  | { t: "ball"; runs: number; extra?: ExtraKind; wicket?: { kind: WicketKind; out: string } }
  | { t: "batter"; id: string }
  | { t: "bowler"; id: string }
  | { t: "swap" }
  /** Corrects a wrongly picked batter: `to` takes over `from`'s place at the crease and the runs scored so far. */
  | { t: "replace"; from: string; to: string }
  | { t: "end" }
) & { at?: string };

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
  toss: Toss | null;
  applied: number;
};

export type ChaseInfo = { target: number; runsNeeded: number; ballsLeft: number; requiredRate: number };

export type InningsSummary = { team: TeamKey; runs: number; wickets: number; overs: string };
export type MatchSummary = {
  a: { name: string; color: string };
  b: { name: string; color: string };
  innings: InningsSummary[];
  result: string;
  line: string;
};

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

export const wicketLabels: Record<WicketKind, string> = {
  bowled: "Bowled",
  caught: "Caught",
  lbw: "LBW",
  runout: "Run out",
  stumped: "Stumped",
  hitwicket: "Hit wicket",
};

export const teamColors = [
  "#22a559",
  "#e0a526",
  "#3b82f6",
  "#ef4444",
  "#a855f7",
  "#14b8a6",
  "#f97316",
  "#ec4899",
] as const;

export const flashColors = {
  four: { background: "#ffc533", text: "#1c1200" },
  six: { background: "#c6ff3d", text: "#0b1a00" },
  wicket: { background: "#ff3b30", text: "#ffffff" },
} as const;

export const MVP_POINTS = { run: 1, four: 1, six: 2, wicket: 20, maiden: 10 };
export const mvpRule = "1 point a run, 1 more for a four, 2 more for a six, 20 a wicket and 10 a maiden over.";

export function other(team: TeamKey): TeamKey {
  return team === "a" ? "b" : "a";
}

/** Overs written the cricket way: 3 overs and 4 balls is "3.4", never a decimal. */
export function oversText(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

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

export function playerRole(teams: Teams, id: string | null): PlayerRole | undefined {
  if (!id) return undefined;
  for (const key of ["a", "b"] as const) {
    const found = teams[key].players.find((p) => p.id === id);
    if (found) return found.role;
  }
  return undefined;
}

export function playerDisplayName(teams: Teams, id: string | null): string {
  const name = playerName(teams, id);
  const role = playerRole(teams, id);
  if (!role) return name;
  return `${name} (${role.toUpperCase()})`;
}

export function battingFirst(toss: Toss): TeamKey {
  return toss.choice === "bat" ? toss.winner : other(toss.winner);
}

export function tossText(teams: Teams, toss: Toss): string {
  return `${teams[toss.winner].name} won the toss and chose to ${toss.choice} first`;
}

export function startProblem(teams: Teams): string | null {
  const a = playingXI(teams.a).length;
  const b = playingXI(teams.b).length;
  if (a < 2 || b < 2) return "Add at least two players to each team.";
  if (a !== b) return `Both teams need the same number of players. ${teams.a.name} has ${a} and ${teams.b.name} has ${b}.`;
  return null;
}

export function allowedWickets(config: Config, extra: ExtraKind | undefined, freeHit: boolean): WicketKind[] {
  if (extra === "nb" || freeHit) return ["runout"];
  if (extra === "wd") return ["stumped", "runout", "hitwicket"];
  if (extra === "b" || extra === "lb") return ["runout"];
  const kinds: WicketKind[] = ["bowled", "caught", "lbw", "runout", "stumped", "hitwicket"];
  return config.lbw ? kinds : kinds.filter((k) => k !== "lbw");
}

export function inTeam(team: Team, id: string): boolean {
  return team.players.some((p) => p.id === id);
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return (words[0] ?? "?").slice(0, 2).toUpperCase();
  const first = words[0] ?? "";
  const second = words[1] ?? "";
  return `${first[0] ?? ""}${second[0] ?? ""}`.toUpperCase();
}

export function dateText(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function timeText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function dateTimeText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function matchTiming(
  events: readonly MatchEvent[],
  createdAt: string,
  updatedAt: string,
): { created: string; firstBall: string | null; lastBall: string | null } {
  const balls = events.filter((e) => e.t === "ball");
  const firstBallEvent = balls[0];
  const lastBallEvent = balls[balls.length - 1];
  return {
    created: createdAt,
    firstBall: firstBallEvent?.at ?? (balls.length > 0 ? createdAt : null),
    lastBall: lastBallEvent?.at ?? (balls.length > 0 ? updatedAt : null),
  };
}
