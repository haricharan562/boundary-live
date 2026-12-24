import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ApiError, getMatch, saveScore } from "@/lib/api.gen";

import { compareRecords, replay, statusOf, summarize, whyNot, type MatchEvent, type MatchState } from "./cricket/engine";
import { matchParts, type Match } from "./data";

export type SaveState = "saved" | "saving" | "failed";

const SAVE_TIMEOUT_MS = 12000;

/** A save that gets no answer counts as failed, so the next one is never stuck behind it. */
function withTimeout<T>(work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("No answer from the server")), SAVE_TIMEOUT_MS);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error("Save failed"));
      },
    );
  });
}

type Work = { version: number; saving: boolean; dirty: boolean; events: MatchEvent[] };

/**
 * The scorer's copy of a match. Every tap shows at once and is saved in order, one save at a time, each
 * against the version the last one returned, so a ball is never counted twice. A save that is refused or
 * gets no answer is retried from the saved record, without losing the taps made since.
 */
export function useScorer(match: Match | null, onMessage: (text: string) => void) {
  const [events, setEvents] = useState<MatchEvent[] | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const work = useRef<Work>({ version: -1, saving: false, dirty: false, events: [] });
  const latest = useRef({ match, onMessage });
  latest.current = { match, onMessage };

  // Take the saved copy when it is newer and nothing of ours is waiting to be saved.
  useEffect(() => {
    if (!match) return;
    const w = work.current;
    if (w.saving || w.dirty || match.version <= w.version) return;
    const next = matchParts(match).events;
    w.version = match.version;
    w.events = next;
    setEvents(next);
  }, [match]);

  const flush = useCallback(async () => {
    const w = work.current;
    if (w.saving) return;
    w.saving = true;
    setSaveState("saving");
    try {
      while (w.dirty) {
        const current = latest.current.match;
        if (!current) break;
        w.dirty = false;
        const snapshot = w.events;
        const { config, teams } = matchParts(current);
        const state = replay(config, teams, snapshot);
        try {
          const saved = await withTimeout(
            saveScore({
              id: current.id,
              baseVersion: w.version,
              events: snapshot,
              summary: summarize(state, config, teams),
              status: statusOf(state),
            }),
          );
          w.version = saved.version;
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 409) throw error;
          // Refused: the saved record moved on. That is our own earlier save when its answer was lost,
          // so carry on from it; only a record that differs from ours replaces what is on screen.
          const fresh = await withTimeout(getMatch({ id: current.id }));
          const theirs = matchParts(fresh).events;
          const verdict = compareRecords(w.events, theirs);
          w.version = fresh.version;
          if (verdict === "ahead") {
            w.dirty = true;
          } else if (verdict === "diverged") {
            w.events = theirs;
            w.dirty = false;
            setEvents(theirs);
            latest.current.onMessage("The score changed on another phone. Showing the latest.");
          }
        }
      }
      setSaveState("saved");
    } catch {
      w.dirty = true;
      setSaveState("failed");
    } finally {
      w.saving = false;
    }
  }, []);

  const commit = useCallback(
    (next: MatchEvent[]) => {
      const w = work.current;
      w.events = next;
      w.dirty = true;
      setEvents(next);
      void flush();
    },
    [flush],
  );

  const state = useMemo<MatchState | null>(() => {
    if (!match || !events) return null;
    const { config, teams } = matchParts(match);
    return replay(config, teams, events);
  }, [match, events]);

  /** Adds an event when the rules allow it; otherwise says why not and returns false. */
  const push = useCallback(
    (event: MatchEvent): boolean => {
      const current = latest.current.match;
      if (!current) return false;
      const { config, teams } = matchParts(current);
      const before = replay(config, teams, work.current.events);
      const reason = whyNot(before, event, config, teams);
      if (reason) {
        latest.current.onMessage(reason);
        return false;
      }
      commit([...work.current.events, event]);
      return true;
    },
    [commit],
  );

  const undo = useCallback((): boolean => {
    if (work.current.events.length === 0) return false;
    commit(work.current.events.slice(0, -1));
    return true;
  }, [commit]);

  const retry = useCallback(() => {
    void flush();
  }, [flush]);

  return { events, state, saveState, push, undo, retry, canUndo: (events?.length ?? 0) > 0 };
}
