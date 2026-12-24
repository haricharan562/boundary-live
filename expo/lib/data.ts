import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { supabase } from "@/integrations/supabase/client";
import { getMatch, listMatches, type GetMatchOutput, type ListMatchesOutput } from "@/lib/api.gen";

import type { Config, MatchEvent, Teams } from "./cricket/engine";

export type MatchCardData = ListMatchesOutput["matches"][number];
export type Match = GetMatchOutput;

export function matchParts(match: Match): { config: Config; teams: Teams; events: MatchEvent[] } {
  return { config: match.config, teams: match.teams, events: match.events as unknown as MatchEvent[] };
}

// One realtime channel per signed-in user. It carries no data: every ring means "fetch again".
const listeners = new Set<() => void>();
let channel: ReturnType<typeof supabase.channel> | null = null;
let channelUser: string | null = null;

function ringAll() {
  for (const ring of listeners) ring();
}

function ensureChannel(userId: string) {
  if (channelUser === userId && channel) return;
  if (channel) supabase.removeChannel(channel).catch(() => {});
  channelUser = userId;
  channel = supabase
    .channel(`user:${userId}`, { config: { private: true } })
    .on("broadcast", { event: "matches_changed" }, ringAll)
    .subscribe((status) => {
      // Missed rings are never replayed, so every (re)connect fetches again.
      if (status === "SUBSCRIBED") ringAll();
    });
}

/** Calls `onRing` when a match the user owns or follows changes, on reconnect, and when the app comes forward. */
export function useDoorbell(userId: string | null, onRing: () => void) {
  const ring = useRef(onRing);
  ring.current = onRing;
  useEffect(() => {
    if (!userId) return;
    ensureChannel(userId);
    const listener = () => ring.current();
    listeners.add(listener);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") listener();
    });
    return () => {
      listeners.delete(listener);
      sub.remove();
    };
  }, [userId]);
}

export function useMatches(userId: string | null) {
  const [matches, setMatches] = useState<MatchCardData[] | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const { matches: next } = await listMatches();
      setMatches(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [userId]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  useDoorbell(userId, reload);
  useEffect(() => {
    if (!userId) setMatches(null);
  }, [userId]);
  return { matches, failed, reload };
}

export function useMatch(id: string, userId: string | null, pollMs = 0) {
  const [match, setMatch] = useState<Match | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const next = await getMatch({ id });
      // An older answer never replaces a newer one.
      setMatch((prev) => (prev && prev.version > next.version ? prev : next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id, userId]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  useDoorbell(userId, reload);
  // A slow safety net beside the doorbell, only while a live match is on screen.
  const live = match?.status === "live";
  useEffect(() => {
    if (!pollMs || !live) return;
    const timer = setInterval(reload, pollMs);
    return () => clearInterval(timer);
  }, [pollMs, live, reload]);
  return { match, failed, reload, setMatch };
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return (words[0] as string).slice(0, 2).toUpperCase();
  return ((words[0] as string)[0] + (words[1] as string)[0]).toUpperCase();
}

export function dateText(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
