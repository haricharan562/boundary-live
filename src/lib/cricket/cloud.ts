// Signed-in matches live in the app's database. Everyone who owns or follows a match is rung on a
// private per-user topic when it changes; the ring carries no data and only means "fetch again".

import { supabase } from "@/integrations/supabase/client";

import { summarize } from "./analytics";
import { replay, statusOf } from "./replay";
import type { LocalMatch } from "./store";
import {
  defaultConfig,
  teamColors,
  type Config,
  type ExtraKind,
  type MatchEvent,
  type Player,
  type Team,
  type Teams,
  type WicketKind,
} from "./types";

const COLUMNS = "id, owner_id, code, tournament, title, config, teams, events, version, created_at, updated_at";
const POLL_MS = 20_000;

const WICKET_KINDS: ReadonlySet<string> = new Set([
  "bowled",
  "caught",
  "lbw",
  "runout",
  "stumped",
  "hitwicket",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toIsoString(value: unknown): string {
  if (typeof value !== "string") return new Date().toISOString();
  const time = Date.parse(value);
  return Number.isNaN(time) ? new Date().toISOString() : new Date(time).toISOString();
}

function numOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function strOr(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function isWicketKind(value: string): value is WicketKind {
  return WICKET_KINDS.has(value);
}

function parseExtraKind(value: unknown): ExtraKind | undefined {
  if (value === "wd" || value === "nb" || value === "b" || value === "lb") return value;
  // Recover matches written when wide was mistakenly serialized as "w".
  if (value === "w") return "wd";
  return undefined;
}

function parseConfig(raw: unknown): Config {
  if (!isRecord(raw)) return { ...defaultConfig };
  return {
    overs: Math.max(1, numOr(raw["overs"], defaultConfig.overs)),
    playersPerTeam: Math.max(2, numOr(raw["playersPerTeam"], defaultConfig.playersPerTeam)),
    wideRuns: Math.max(0, numOr(raw["wideRuns"], defaultConfig.wideRuns)),
    wideEvery: Math.max(1, numOr(raw["wideEvery"], defaultConfig.wideEvery)),
    wideCountPerOver: boolOr(raw["wideCountPerOver"], defaultConfig.wideCountPerOver),
    noBallRuns: Math.max(0, numOr(raw["noBallRuns"], defaultConfig.noBallRuns)),
    freeHit: boolOr(raw["freeHit"], defaultConfig.freeHit),
    byes: boolOr(raw["byes"], defaultConfig.byes),
    legByes: boolOr(raw["legByes"], defaultConfig.legByes),
    lbw: boolOr(raw["lbw"], defaultConfig.lbw),
    lastManStands: boolOr(raw["lastManStands"], defaultConfig.lastManStands),
    powerplayOvers: Math.max(0, numOr(raw["powerplayOvers"], defaultConfig.powerplayOvers)),
    bowlerCount: Math.max(0, numOr(raw["bowlerCount"], 0)),
    maxOversPerBowler: Math.max(0, numOr(raw["maxOversPerBowler"], 0)),
    topBowlersCount: Math.max(0, numOr(raw["topBowlersCount"], 0)),
    otherMaxOversPerBowler: Math.max(0, numOr(raw["otherMaxOversPerBowler"], 0)),
  };
}

function parsePlayer(raw: unknown): Player | null {
  if (!isRecord(raw)) return null;
  const id = strOr(raw["id"], "");
  const name = strOr(raw["name"], "");
  if (!id || !name) return null;
  const role = raw["role"] === "c" || raw["role"] === "vc" ? raw["role"] : undefined;
  const sub =
    typeof raw["sub"] === "boolean"
      ? raw["sub"]
      : typeof raw["inXI"] === "boolean"
        ? !raw["inXI"]
        : false;
  return {
    id,
    name,
    sub,
    ...(role ? { role } : {}),
  };
}

function parseTeam(raw: unknown, fallbackName: string, fallbackColor: string): Team {
  if (!isRecord(raw)) {
    return { name: fallbackName, color: fallbackColor, players: [] };
  }
  const players: Player[] = [];
  if (Array.isArray(raw["players"])) {
    for (const item of raw["players"]) {
      const parsed = parsePlayer(item);
      if (parsed) players.push(parsed);
    }
  }
  return {
    name: strOr(raw["name"], fallbackName),
    color: strOr(raw["color"], fallbackColor),
    players,
  };
}

function parseTeams(raw: unknown): Teams | null {
  if (!isRecord(raw)) return null;
  return {
    a: parseTeam(raw["a"], "Team A", teamColors[0]),
    b: parseTeam(raw["b"], "Team B", teamColors[1]),
  };
}

function parseEvents(raw: unknown): MatchEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: MatchEvent[] = [];
  for (const item of raw) {
    if (!isRecord(item) || typeof item["t"] !== "string") continue;
    const t = item["t"];
    const at = typeof item["at"] === "string" ? item["at"] : undefined;
    const stamp = at ? { at } : {};
    if (t === "innings" && (item["batting"] === "a" || item["batting"] === "b")) {
      const tossRaw = isRecord(item["toss"]) ? item["toss"] : null;
      const toss =
        tossRaw &&
        (tossRaw["winner"] === "a" || tossRaw["winner"] === "b") &&
        (tossRaw["choice"] === "bat" || tossRaw["choice"] === "bowl")
          ? { winner: tossRaw["winner"], choice: tossRaw["choice"] }
          : undefined;
      out.push({
        t: "innings",
        batting: item["batting"],
        striker: strOr(item["striker"], ""),
        nonStriker: typeof item["nonStriker"] === "string" ? item["nonStriker"] : null,
        bowler: strOr(item["bowler"], ""),
        ...(toss ? { toss } : {}),
        ...stamp,
      });
    } else if (t === "ball") {
      const extra = parseExtraKind(item["extra"]);
      const wicketRaw = isRecord(item["wicket"]) ? item["wicket"] : null;
      const rawKind = wicketRaw && typeof wicketRaw["kind"] === "string" ? wicketRaw["kind"] : "";
      const wicket =
        wicketRaw && isWicketKind(rawKind) && typeof wicketRaw["out"] === "string"
          ? { kind: rawKind, out: wicketRaw["out"] }
          : undefined;
      out.push({
        t: "ball",
        runs: numOr(item["runs"], 0),
        ...(extra ? { extra } : {}),
        ...(wicket ? { wicket } : {}),
        ...stamp,
      });
    } else if (t === "batter" && typeof item["id"] === "string") {
      out.push({ t: "batter", id: item["id"], ...stamp });
    } else if (t === "bowler" && typeof item["id"] === "string") {
      out.push({ t: "bowler", id: item["id"], ...stamp });
    } else if (t === "replace" && typeof item["from"] === "string" && typeof item["to"] === "string") {
      out.push({ t: "replace", from: item["from"], to: item["to"], ...stamp });
    } else if (t === "swap") {
      out.push({ t: "swap", ...stamp });
    } else if (t === "end") {
      out.push({ t: "end", ...stamp });
    }
  }
  return out;
}

type MatchRow = {
  id: string;
  owner_id: string;
  code: string;
  tournament: string;
  title: string;
  config: unknown;
  teams: unknown;
  events: unknown;
  version: number;
  created_at: string;
  updated_at: string;
};

function rowToMatch(row: MatchRow, uid: string): LocalMatch | null {
  const teams = parseTeams(row.teams);
  if (!teams) return null;
  const config = parseConfig(row.config);
  const events = parseEvents(row.events);
  // Always recompute state and summary from the events, so an older or partial row can never crash a card.
  const state = replay(config, teams, events);
  return {
    id: row.id,
    code: row.code,
    tournament: row.tournament,
    title: row.title,
    status: statusOf(state),
    config,
    teams,
    events,
    summary: summarize(state, config, teams),
    isOwner: row.owner_id === uid,
    version: row.version,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

/** Matches created here whose first save has not landed yet: a refetch must not drop them. */
const pendingCreates = new Set<string>();
const refetchers = new Set<() => void>();

function refetchAll(): void {
  for (const refetch of refetchers) refetch();
}

/**
 * Folds a fresh list from the database into what the screen holds. A local copy that is ahead of the
 * database (a ball tapped a moment ago) is kept, so a slow answer never takes a ball back.
 */
export function mergeCloudMatches(local: readonly LocalMatch[], incoming: readonly LocalMatch[]): LocalMatch[] {
  const localById = new Map(local.map((m) => [m.id, m]));
  const merged = incoming.map((next) => {
    const mine = localById.get(next.id);
    return mine && mine.isOwner && mine.version > next.version ? mine : next;
  });
  const seen = new Set(incoming.map((m) => m.id));
  for (const mine of local) {
    if (!seen.has(mine.id) && pendingCreates.has(mine.id)) merged.push(mine);
  }
  return merged.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function subscribeCloudMatches(
  uid: string,
  onMatches: (matches: LocalMatch[]) => void,
  onError?: (err: Error) => void,
): () => void {
  let stopped = false;
  let loading = false;
  let again = false;

  const load = async (): Promise<void> => {
    if (stopped) return;
    if (loading) {
      again = true;
      return;
    }
    loading = true;
    try {
      // Row-level rules return only matches this user owns or follows.
      const { data, error } = await supabase
        .from("matches")
        .select(COLUMNS)
        .order("updated_at", { ascending: false })
        .order("id", { ascending: true })
        .limit(100);
      if (error) throw new Error(error.message);
      if (stopped) return;
      const next: LocalMatch[] = [];
      for (const row of data) {
        const parsed = rowToMatch(row, uid);
        if (parsed) next.push(parsed);
      }
      onMatches(next);
    } catch (error) {
      if (!stopped && onError) onError(error instanceof Error ? error : new Error("Couldn't load matches"));
    } finally {
      loading = false;
      if (again) {
        again = false;
        void load();
      }
    }
  };
  const refetch = () => {
    void load();
  };

  refetchers.add(refetch);
  const channel = supabase
    .channel(`user:${uid}`, { config: { private: true } })
    .on("broadcast", { event: "matches_changed" }, refetch)
    .subscribe((status) => {
      // Missed rings are never replayed, so every (re)connect fetches again.
      if (status === "SUBSCRIBED") refetch();
    });

  const onVisible = () => {
    if (document.visibilityState === "visible") refetch();
  };
  document.addEventListener("visibilitychange", onVisible);
  // A slow safety net beside the doorbell, only while the page is in front.
  const timer = window.setInterval(onVisible, POLL_MS);
  refetch();

  return () => {
    stopped = true;
    refetchers.delete(refetch);
    document.removeEventListener("visibilitychange", onVisible);
    window.clearInterval(timer);
    void supabase.removeChannel(channel);
  };
}

function cleanTitle(match: LocalMatch): string {
  return (match.title.trim() || "Cricket Match").slice(0, 120);
}

export async function createCloudMatch(uid: string, match: LocalMatch): Promise<void> {
  pendingCreates.add(match.id);
  try {
    const { error } = await supabase.from("matches").insert({
      id: match.id,
      owner_id: uid,
      code: match.code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10),
      tournament: match.tournament.slice(0, 80),
      title: cleanTitle(match),
      status: match.status,
      config: match.config,
      teams: match.teams,
      events: match.events,
      summary: match.summary,
      version: Math.max(1, match.version),
    });
    if (error) throw new Error(error.message);
  } finally {
    pendingCreates.delete(match.id);
    refetchAll();
  }
}

// Saves for one match run one at a time and in order; when several wait, only the newest is sent.
const saving = new Map<string, Promise<void>>();
const waiting = new Map<string, LocalMatch>();

async function writeMatch(match: LocalMatch): Promise<void> {
  // Lands only on an older version, so a repeated or late save can never undo a newer one.
  const { data, error } = await supabase
    .from("matches")
    .update({
      tournament: match.tournament.slice(0, 80),
      title: cleanTitle(match),
      status: match.status,
      config: match.config,
      teams: match.teams,
      events: match.events,
      summary: match.summary,
      version: match.version,
      updated_at: new Date().toISOString(),
    })
    .eq("id", match.id)
    .lt("version", match.version)
    .select("version")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) {
    refetchAll();
    throw new Error("The score changed elsewhere. Showing the latest.");
  }
}

export function updateCloudMatch(match: LocalMatch): Promise<void> {
  waiting.set(match.id, match);
  const previous = saving.get(match.id) ?? Promise.resolve();
  const run = previous
    .catch(() => {})
    .then(async () => {
      const latest = waiting.get(match.id);
      // A newer save for this match already went out with everything this one held.
      if (!latest || latest.version > match.version) return;
      waiting.delete(match.id);
      await writeMatch(latest);
    });
  saving.set(match.id, run);
  return run;
}

/** The owner deletes the match; a follower stops following it. */
export async function deleteCloudMatch(matchId: string): Promise<void> {
  waiting.delete(matchId);
  const owned = await supabase.from("matches").delete().eq("id", matchId).select("id");
  if (owned.error) throw new Error(owned.error.message);
  if (owned.data.length > 0) return;
  const followed = await supabase.from("match_followers").delete().eq("match_id", matchId);
  if (followed.error) throw new Error(followed.error.message);
  refetchAll();
}

/** Follows the match with this room code. Resolves to null when no match has the code. */
export async function joinCloudMatch(uid: string, code: string): Promise<LocalMatch | null> {
  const joined = await supabase.rpc("join_match", { p_code: code });
  if (joined.error) throw new Error(joined.error.message);
  if (!joined.data) return null;
  const { data, error } = await supabase.from("matches").select(COLUMNS).eq("id", joined.data).maybeSingle();
  if (error) throw new Error(error.message);
  refetchAll();
  return data ? rowToMatch(data, uid) : null;
}
