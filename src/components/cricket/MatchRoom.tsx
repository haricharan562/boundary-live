import {
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  Flag,
  Home,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";

import { formatBowlingRule } from "@/lib/cricket/bowling";
import { playingXI, replay, whyNot, yetToBat } from "@/lib/cricket/replay";
import { updateMatchEvents, updateMatchSetup, type LocalMatch } from "@/lib/cricket/store";
import {
  playerName,
  startProblem,
  tossText,
  type Config,
  type MatchEvent,
  type Teams,
} from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

import { RulesEditor, TeamsEditor } from "./MatchSetup";
import { MatchTimingBar } from "./MatchTimingBar";
import { MvpCard } from "./MvpCard";
import { PickPlayer, StartInnings } from "./Pickers";
import { RematchSetup } from "./RematchSetup";
import { Crease, EventFlash, ScoreBoard } from "./ScoreBoard";
import { ScorePad } from "./ScorePad";
import { CommentaryList, Highlights, OverSummaries, RecentOvers, Scorecard } from "./Scorecard";
import { TeamsPreview } from "./TeamsPreview";
import { SectionTitle, StatusPill } from "./parts";

type ViewMode = "room" | "score" | "teams" | "teams-preview" | "rules" | "rematch";
type Tab = "live" | "scorecard" | "commentary";

function EditorHeader({ title, onBack, label = "Back" }: { title: string; onBack: () => void; label?: string }) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
        aria-label={label}
      >
        <ArrowLeft className="h-5 w-5" />
      </button>
      <h1 className="font-display text-2xl font-bold text-foreground">{title}</h1>
    </div>
  );
}

export function MatchRoom({
  match,
  initialView = "room",
  onBack,
  onUpdate,
  onDelete,
  onRematch,
  onNotify,
}: {
  match: LocalMatch;
  initialView?: "room" | "score";
  onBack: () => void;
  onUpdate: (next: LocalMatch) => void;
  onDelete: (id: string) => void;
  onRematch: (input: { tournament: string; title: string; teams: Teams; config: Config }) => void;
  onNotify: (message: string) => void;
}) {
  const [view, setView] = useState<ViewMode>(initialView);
  const [tab, setTab] = useState<Tab>("live");
  const [copied, setCopied] = useState(false);
  const [editingBatter, setEditingBatter] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [rematchMode, setRematchMode] = useState(false);
  const [draftTeams, setDraftTeams] = useState<Teams>(match.teams);
  const [draftConfig, setDraftConfig] = useState<Config>(match.config);

  const state = useMemo(() => replay(match.config, match.teams, match.events), [match]);
  const inn = state.innings[state.innings.length - 1];
  const upcoming = state.phase === "setup";
  const live = state.phase === "live" && Boolean(inn);
  const done = state.phase === "done";
  const problem = startProblem(match.teams);
  const picked = { a: playingXI(match.teams.a).length, b: playingXI(match.teams.b).length };
  const spacedCode = `${match.code.slice(0, 3)} ${match.code.slice(3)}`;

  const pushEvent = (event: MatchEvent): boolean => {
    const reason = whyNot(state, event, match.config, match.teams);
    if (reason) {
      onNotify(reason);
      return false;
    }
    const stamped: MatchEvent = { ...event, at: event.at ?? new Date().toISOString() };
    onUpdate(updateMatchEvents(match, [...match.events, stamped]));
    return true;
  };

  const undoLast = (): boolean => {
    if (match.events.length === 0) return false;
    onUpdate(updateMatchEvents(match, match.events.slice(0, -1)));
    onNotify("Last action undone");
    return true;
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(match.code);
      setCopied(true);
      onNotify(`Room code ${spacedCode} copied`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify(`Room code: ${spacedCode}`);
    }
  };

  const openRematch = () => {
    setDraftTeams({
      a: { ...match.teams.a, players: match.teams.a.players.map((p) => ({ ...p })) },
      b: { ...match.teams.b, players: match.teams.b.players.map((p) => ({ ...p })) },
    });
    setDraftConfig({ ...match.config });
    setRematchMode(true);
    setView("rematch");
  };

  const activeTeams = rematchMode ? draftTeams : match.teams;
  const activeConfig = rematchMode ? draftConfig : match.config;
  const exitEditor = () => setView(rematchMode ? "rematch" : "room");

  if (view === "rematch") {
    return (
      <RematchSetup
        teams={draftTeams}
        config={draftConfig}
        onBack={() => {
          setRematchMode(false);
          setView("room");
        }}
        onEditTeams={() => setView("teams")}
        onEditRules={() => setView("rules")}
        onConfirm={() => {
          const baseTitle = match.title.replace(/\s*\(Rematch(?:\s+\d+)?\)$/i, "").trim();
          onRematch({
            tournament: match.tournament,
            title: `${baseTitle || `${draftTeams.a.name} vs ${draftTeams.b.name}`} (Rematch)`,
            teams: draftTeams,
            config: { ...draftConfig, powerplayOvers: Math.min(draftConfig.powerplayOvers, draftConfig.overs) },
          });
        }}
      />
    );
  }

  if (view === "teams") {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 pb-16">
        <EditorHeader title="Teams and players" onBack={exitEditor} />
        <TeamsEditor
          teams={activeTeams}
          playersPerTeam={activeConfig.playersPerTeam}
          onChange={(teams) => {
            if (rematchMode) setDraftTeams(teams);
            else onUpdate(updateMatchSetup(match, { teams }));
          }}
        />
        <button
          type="button"
          onClick={() => setView("teams-preview")}
          className="min-h-[48px] rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Preview teams
        </button>
      </div>
    );
  }

  if (view === "teams-preview") {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 pb-16">
        <EditorHeader title="Team preview" onBack={() => setView("teams")} label="Back to edit teams" />
        <TeamsPreview
          teams={activeTeams}
          onEdit={() => setView("teams")}
          onConfirm={exitEditor}
          confirmLabel={rematchMode ? "Save for rematch" : "Confirm teams"}
        />
      </div>
    );
  }

  if (view === "rules") {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 pb-16">
        <EditorHeader title="Match rules" onBack={exitEditor} />
        <RulesEditor
          config={activeConfig}
          onChange={(config) => {
            if (rematchMode) setDraftConfig(config);
            else onUpdate(updateMatchSetup(match, { config }));
          }}
        />
        <button
          type="button"
          onClick={exitEditor}
          className="min-h-[48px] rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Done
        </button>
      </div>
    );
  }

  const roomCodeCard = (
    <div className="flex items-center gap-3 rounded-2xl bg-card p-3.5 ring-1 ring-border">
      <div className="flex-1">
        <p className="text-[11px] text-muted-foreground">Room ID / Code</p>
        <p className="font-display text-xl font-bold leading-tight tracking-[0.16em] text-foreground">
          {spacedCode}
        </p>
        <p className="text-[11px] text-muted-foreground">
          Share this code to follow live updates automatically.
        </p>
      </div>
      <button
        type="button"
        onClick={copyCode}
        aria-label="Copy room code"
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
      >
        {copied ? <Check className="h-4.5 w-4.5 text-live" /> : <Copy className="h-4.5 w-4.5" />}
      </button>
    </div>
  );

  if (view === "score") {
    const scoring =
      live && inn && !inn.needsBatter && !inn.needsBowler && Boolean(inn.bowler) && Boolean(inn.striker);
    return (
      <div className="mx-auto flex h-dvh w-full max-w-2xl flex-col overflow-hidden bg-background">
        {/* Locked live score header */}
        <header className="shrink-0 border-b border-border bg-background/95 px-4 pt-3 pb-2.5 backdrop-blur">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setView("room")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
                aria-label="Back to match room"
              >
                <ArrowLeft className="h-4.5 w-4.5" />
              </button>
              <h1 className="font-display text-xl font-bold text-foreground">Scoring</h1>
            </div>
            {live ? (
              <button
                type="button"
                onClick={() => {
                  if (pushEvent({ t: "end" })) onNotify("Innings ended");
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-secondary px-2.5 text-[11px] font-semibold text-foreground hover:bg-muted"
              >
                <Flag className="h-3.5 w-3.5" />
                End innings
              </button>
            ) : null}
          </div>
          <ScoreBoard state={state} config={match.config} teams={match.teams} />
          <MatchTimingBar
            events={match.events}
            createdAt={match.createdAt}
            updatedAt={match.updatedAt}
            done={done}
            compact
            className="mt-2"
          />
        </header>

        {/* Scrollable scoring content */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="flex flex-col gap-4 pb-3">
            {state.phase === "setup" || state.phase === "break" ? (
              <StartInnings
                key={state.innings.length}
                state={state}
                config={match.config}
                teams={match.teams}
                onConfigChange={(config) => onUpdate(updateMatchSetup(match, { config }))}
                onStart={pushEvent}
              />
            ) : null}

            {live && inn && inn.needsBatter ? (
              <PickPlayer
                title="Next batter"
                detail={`${inn.wickets} down. Who comes in?`}
                players={yetToBat(inn, match.teams[inn.batting])}
                onPick={(id) => pushEvent({ t: "batter", id })}
              />
            ) : null}

            {live && inn && !inn.needsBatter && (inn.needsBowler || !inn.bowler) ? (
              <PickPlayer
                title={`Bowler for over ${inn.overs.length + 1}`}
                detail="The bowler of the last over can't bowl this one."
                players={playingXI(match.teams[inn.bowling])}
                inn={inn}
                config={match.config}
                onPick={(id) => pushEvent({ t: "bowler", id })}
              />
            ) : null}

            {live && inn && (inn.needsBatter || inn.needsBowler) ? (
              <button
                type="button"
                disabled={match.events.length === 0}
                onClick={undoLast}
                className="min-h-[40px] self-start rounded-xl bg-secondary px-4 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40"
              >
                Undo last action
              </button>
            ) : null}

            {scoring && inn ? (
              <div className="rounded-2xl bg-card p-3.5 ring-1 ring-border">
                <Crease inn={inn} teams={match.teams} />
                {editingBatter ? (
                  <div className="mt-3">
                    <PickPlayer
                      title={`Replace ${playerName(match.teams, editingBatter)}`}
                      detail="The new batter takes over this place and score."
                      players={yetToBat(inn, match.teams[inn.batting])}
                      onPick={(to) => {
                        pushEvent({ t: "replace", from: editingBatter, to });
                        setEditingBatter(null);
                      }}
                    />
                  </div>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[inn.striker, inn.nonStriker].map((id) =>
                    id ? (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setEditingBatter(editingBatter === id ? null : id)}
                        className="rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        Edit {playerName(match.teams, id)}
                      </button>
                    ) : null,
                  )}
                </div>
              </div>
            ) : null}

            {done ? (
              <div className="flex flex-col gap-3">
                <MvpCard state={state} teams={match.teams} />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTab("scorecard");
                      setView("room");
                    }}
                    className="min-h-[40px] flex-1 rounded-xl bg-secondary px-3 text-xs font-semibold text-foreground hover:bg-muted"
                  >
                    View full scorecard
                  </button>
                  <button
                    type="button"
                    onClick={undoLast}
                    className="min-h-[40px] flex-1 rounded-xl px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    Undo last ball
                  </button>
                </div>
              </div>
            ) : null}

            <OverSummaries state={state} teams={match.teams} />
          </div>
        </div>

        {/* Locked run pad at bottom when scoring */}
        {scoring && inn ? (
          <footer className="shrink-0 border-t border-border bg-background/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur">
            <ScorePad
              inn={inn}
              config={match.config}
              teams={match.teams}
              canUndo={match.events.length > 0}
              compact
              onBall={pushEvent}
              onUndo={undoLast}
              onSwap={() => pushEvent({ t: "swap" })}
            />
          </footer>
        ) : done ? (
          <footer className="shrink-0 border-t border-border bg-background/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-secondary px-4 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <Home className="h-3.5 w-3.5" />
                Home
              </button>
              <button
                type="button"
                onClick={openRematch}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Start rematch
              </button>
            </div>
          </footer>
        ) : null}

        <EventFlash state={state} />
      </div>
    );
  }

  const canScore = match.isOwner && !done;
  const showPostMatchBar = match.isOwner && done;

  return (
    <div className="mx-auto flex h-dvh w-full max-w-2xl flex-col overflow-hidden bg-background">
      {/* Locked top header: title, status, live scoreboard, and tabs */}
      <header className="shrink-0 border-b border-border bg-background/95 px-4 pt-3 pb-2.5 backdrop-blur">
        <div className="mb-2 flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
              aria-label="Back to matches"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-bold leading-tight text-foreground">
                {match.title}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <StatusPill status={match.status} />
                <span className="truncate">{match.tournament || `${match.config.overs} ov`}</span>
              </div>
            </div>
          </div>
          {!match.isOwner ? null : confirmDelete ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onDelete(match.id)}
                className="rounded-lg bg-destructive px-2.5 py-1 text-[11px] font-semibold text-destructive-foreground"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg bg-secondary px-2 py-1 text-[11px] font-semibold text-foreground"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              aria-label="Delete match"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <ScoreBoard state={state} config={match.config} teams={match.teams} />

        {state.toss ? (
          <p className="mt-1.5 text-[11px] text-muted-foreground">{tossText(match.teams, state.toss)}</p>
        ) : null}

        <MatchTimingBar
          events={match.events}
          createdAt={match.createdAt}
          updatedAt={match.updatedAt}
          done={done}
          compact
          className="mt-1.5"
        />

        {!upcoming ? (
          <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1" role="tablist">
            {(["live", "scorecard", "commentary"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn(
                  "min-h-[32px] rounded-lg text-xs font-semibold capitalize transition-colors",
                  tab === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {/* Scrollable body below locked live score & tabs */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="flex flex-col gap-5 pb-4">
          {done ? <MvpCard state={state} teams={match.teams} /> : null}

          {upcoming ? (
            <div>
              <SectionTitle>Before the first ball</SectionTitle>
              <div className="overflow-hidden rounded-2xl bg-card ring-1 ring-border">
                <button
                  type="button"
                  disabled={!match.isOwner}
                  onClick={() => setView("teams")}
                  className="flex min-h-[58px] w-full items-center gap-3 border-b border-border px-4 text-left hover:bg-secondary/50 disabled:cursor-default disabled:hover:bg-transparent"
                >
                  <Users className="h-4.5 w-4.5 shrink-0 text-primary" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Teams and players</p>
                    <p className="text-xs text-muted-foreground">
                      {match.teams.a.name} {picked.a} · {match.teams.b.name} {picked.b} in the playing side
                    </p>
                  </div>
                  {match.isOwner ? <ChevronRight className="h-4 w-4 text-muted-foreground" /> : null}
                </button>
                <button
                  type="button"
                  disabled={!match.isOwner}
                  onClick={() => setView("rules")}
                  className="flex min-h-[58px] w-full items-center gap-3 px-4 text-left hover:bg-secondary/50 disabled:cursor-default disabled:hover:bg-transparent"
                >
                  <SlidersHorizontal className="h-4.5 w-4.5 shrink-0 text-primary" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">Match rules</p>
                    <p className="text-xs text-muted-foreground">
                      {match.config.overs} overs · {match.config.playersPerTeam} a side · {formatBowlingRule(match.config)}
                    </p>
                  </div>
                  {match.isOwner ? <ChevronRight className="h-4 w-4 text-muted-foreground" /> : null}
                </button>
              </div>
            </div>
          ) : null}

          {!upcoming && tab === "live" && inn ? (
            <div className="flex flex-col gap-5">
              {state.phase === "live" ? (
                <div className="rounded-2xl bg-card p-3.5 ring-1 ring-border">
                  <Crease inn={inn} teams={match.teams} />
                </div>
              ) : null}
              <RecentOvers inn={inn} teams={match.teams} />
              <OverSummaries state={state} teams={match.teams} />
            </div>
          ) : null}

          {!upcoming && tab === "scorecard" ? (
            <div className="flex flex-col gap-5">
              <Scorecard state={state} config={match.config} teams={match.teams} />
              <Highlights state={state} teams={match.teams} hideMvp />
            </div>
          ) : null}

          {!upcoming && tab === "commentary" ? <CommentaryList state={state} /> : null}

          {roomCodeCard}
        </div>
      </div>

      {/* Locked bottom action bar */}
      {canScore ? (
        <footer className="shrink-0 border-t border-border bg-background/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <div className="flex flex-col gap-1.5">
            {upcoming && problem ? (
              <p className="text-center text-xs text-muted-foreground">{problem}</p>
            ) : null}
            <button
              type="button"
              disabled={upcoming && Boolean(problem)}
              onClick={() => setView("score")}
              className="min-h-[44px] w-full rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
            >
              {upcoming ? "Toss & start match" : state.phase === "break" ? "Start second innings" : "Continue scoring"}
            </button>
          </div>
        </footer>
      ) : null}

      {showPostMatchBar ? (
        <footer className="shrink-0 border-t border-border bg-background/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-secondary px-4 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <Home className="h-3.5 w-3.5" />
              Home
            </button>
            <button
              type="button"
              onClick={openRematch}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Start rematch
            </button>
          </div>
        </footer>
      ) : null}

      <EventFlash state={state} bright={!match.isOwner} />
    </div>
  );
}
