// Local persistent match store backed by localStorage (cross-tab live sync via native storage events).

import { summarize } from "./analytics";
import { replay, statusOf } from "./replay";
import type { Config, MatchEvent, MatchSummary, Teams } from "./types";

export type LocalMatch = {
  id: string;
  code: string;
  tournament: string;
  title: string;
  status: "upcoming" | "live" | "completed";
  config: Config;
  teams: Teams;
  events: MatchEvent[];
  summary: MatchSummary;
  isOwner: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
};

const STORAGE_KEY = "cricplay.matches.v1";
const THEME_KEY = "cricplay.theme.v1";
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLocalMatch(value: unknown): value is LocalMatch {
  if (!isRecord(value)) return false;
  return (
    typeof value["id"] === "string" &&
    typeof value["code"] === "string" &&
    typeof value["title"] === "string" &&
    typeof value["tournament"] === "string" &&
    (value["status"] === "upcoming" || value["status"] === "live" || value["status"] === "completed") &&
    isRecord(value["config"]) &&
    isRecord(value["teams"]) &&
    Array.isArray(value["events"]) &&
    isRecord(value["summary"]) &&
    typeof value["isOwner"] === "boolean" &&
    typeof value["version"] === "number" &&
    typeof value["createdAt"] === "string" &&
    typeof value["updatedAt"] === "string"
  );
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function generateRoomCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const bytes = new Uint8Array(6);
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 6; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
    const code = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length] ?? "A").join("");
    if (!existingCodes.has(code)) return code;
  }
  return `CP${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export function subscribeMatches(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
  };
}

export function loadMatches(): LocalMatch[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLocalMatch);
  } catch {
    return [];
  }
}

export function saveMatches(matches: LocalMatch[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
  } catch {
    // Storage quota full or blocked.
  }
}

export function buildMatch(input: {
  tournament: string;
  title: string;
  teams: Teams;
  config: Config;
  existingCodes: Set<string>;
}): LocalMatch {
  const now = new Date().toISOString();
  const state = replay(input.config, input.teams, []);
  return {
    id: generateId(),
    code: generateRoomCode(input.existingCodes),
    tournament: input.tournament.trim(),
    title: input.title.trim() || `${input.teams.a.name} vs ${input.teams.b.name}`,
    status: statusOf(state),
    config: input.config,
    teams: input.teams,
    events: [],
    summary: summarize(state, input.config, input.teams),
    isOwner: true,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateMatchEvents(match: LocalMatch, events: MatchEvent[]): LocalMatch {
  const state = replay(match.config, match.teams, events);
  return {
    ...match,
    events,
    status: statusOf(state),
    summary: summarize(state, match.config, match.teams),
    version: match.version + 1,
    updatedAt: new Date().toISOString(),
  };
}

export function updateMatchSetup(
  match: LocalMatch,
  patch: Partial<Pick<LocalMatch, "tournament" | "title" | "teams" | "config">>,
): LocalMatch {
  const teams = patch.teams ?? match.teams;
  const config = patch.config ?? match.config;
  const state = replay(config, teams, match.events);
  return {
    ...match,
    tournament: patch.tournament ?? match.tournament,
    title: patch.title ?? match.title,
    teams,
    config,
    status: statusOf(state),
    summary: summarize(state, config, teams),
    version: match.version + 1,
    updatedAt: new Date().toISOString(),
  };
}

export function loadTheme(): "dark" | "light" {
  if (typeof window === "undefined") return "dark";
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function saveTheme(theme: "dark" | "light"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors.
  }
}
