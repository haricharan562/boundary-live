import { z } from "zod/v4";

// Shared shapes for the match operations the phone app calls. Client-safe: no server imports.

export const Player = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(40),
  sub: z.boolean(),
  role: z.enum(["c", "vc"]).optional(),
});
export const Team = z.object({
  name: z.string().trim().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  players: z.array(Player).max(30),
});
export const Teams = z.object({ a: Team, b: Team });

export const Config = z.object({
  overs: z.number().int().min(1).max(100),
  playersPerTeam: z.number().int().min(2).max(15),
  wideRuns: z.number().int().min(0).max(5),
  wideEvery: z.number().int().min(1).max(3).default(1),
  wideCountPerOver: z.boolean().default(false),
  noBallRuns: z.number().int().min(0).max(5),
  freeHit: z.boolean(),
  byes: z.boolean(),
  legByes: z.boolean(),
  lbw: z.boolean(),
  lastManStands: z.boolean(),
  powerplayOvers: z.number().int().min(0).max(100),
  bowlerCount: z.number().int().min(0).max(15).default(0),
  maxOversPerBowler: z.number().int().min(0).max(100).default(0),
  topBowlersCount: z.number().int().min(0).max(15).default(0),
  otherMaxOversPerBowler: z.number().int().min(0).max(100).default(0),
});

const playerId = z.string().min(1).max(40);
const Toss = z.object({ winner: z.enum(["a", "b"]), choice: z.enum(["bat", "bowl"]) });
export const MatchEventInput = z.discriminatedUnion("t", [
  z.object({ t: z.literal("innings"), batting: z.enum(["a", "b"]), striker: playerId, nonStriker: playerId.nullable(), bowler: playerId, toss: Toss.optional() }),
  z.object({
    t: z.literal("ball"),
    runs: z.number().int().min(0).max(7),
    extra: z.enum(["wd", "nb", "b", "lb"]).optional(),
    wicket: z
      .object({ kind: z.enum(["bowled", "caught", "lbw", "runout", "stumped", "hitwicket"]), out: playerId })
      .optional(),
  }),
  z.object({ t: z.literal("batter"), id: playerId }),
  z.object({ t: z.literal("bowler"), id: playerId }),
  z.object({ t: z.literal("swap") }),
  z.object({ t: z.literal("replace"), from: playerId, to: playerId }),
  z.object({ t: z.literal("end") }),
]);

const SummaryTeam = z.object({ name: z.string().max(40), color: z.string().max(9) });
export const Summary = z.object({
  a: SummaryTeam,
  b: SummaryTeam,
  // `team` is "a" or "b"; kept a plain string so older app versions never meet a value they cannot read.
  innings: z.array(z.object({ team: z.string().max(1), runs: z.number().int(), wickets: z.number().int(), overs: z.string().max(8) })).max(4),
  result: z.string().max(120),
  line: z.string().max(160),
});

// `status` is "upcoming", "live" or "completed", sent as a plain string for the same reason.
export const MatchCard = z.object({
  id: z.uuid(),
  code: z.string(),
  tournament: z.string(),
  title: z.string(),
  status: z.string(),
  summary: Summary,
  isOwner: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

export const MatchDetail = MatchCard.extend({
  config: Config,
  teams: Teams,
  // Each event has the shape of MatchEventInput; the phone's scoring engine reads them.
  events: z.array(z.record(z.string(), z.unknown())),
  version: z.number().int(),
});

const StoredEvents = z.array(z.record(z.string(), z.unknown()));

export const defaultConfig: z.infer<typeof Config> = {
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

export function emptySummary(teams: z.infer<typeof Teams>, config: z.infer<typeof Config>): z.infer<typeof Summary> {
  return {
    a: { name: teams.a.name, color: teams.a.color },
    b: { name: teams.b.name, color: teams.b.color },
    innings: [],
    result: "",
    line: `${config.overs} overs a side`,
  };
}

type Row = {
  id: string;
  owner_id: string;
  code: string;
  tournament: string;
  title: string;
  status: string;
  summary: unknown;
  created_at: string;
  updated_at: string;
};

const iso = (value: string) => new Date(value).toISOString();

function readSummary(value: unknown): z.infer<typeof Summary> {
  const parsed = Summary.safeParse(value);
  if (parsed.success) return parsed.data;
  return { a: { name: "Team A", color: "#22a559" }, b: { name: "Team B", color: "#e0a526" }, innings: [], result: "", line: "" };
}

export function toCard(row: Row, userId: string): z.infer<typeof MatchCard> {
  return {
    id: row.id,
    code: row.code,
    tournament: row.tournament,
    title: row.title,
    status: row.status,
    summary: readSummary(row.summary),
    isOwner: row.owner_id === userId,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

export function toDetail(
  row: Row & { config: unknown; teams: unknown; events: unknown; version: number },
  userId: string,
): z.infer<typeof MatchDetail> {
  const config = Config.safeParse(row.config);
  const teams = Teams.parse(row.teams);
  const events = StoredEvents.safeParse(row.events);
  return {
    ...toCard(row, userId),
    config: config.success ? config.data : defaultConfig,
    teams,
    events: events.success ? events.data : [],
    version: row.version,
  };
}

export const CARD_COLUMNS = "id, owner_id, code, tournament, title, status, summary, created_at, updated_at" as const;
export const DETAIL_COLUMNS =
  "id, owner_id, code, tournament, title, status, summary, created_at, updated_at, config, teams, events, version" as const;
