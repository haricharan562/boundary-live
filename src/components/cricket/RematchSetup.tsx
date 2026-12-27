import { ArrowLeft, ChevronRight, RotateCcw, SlidersHorizontal, Users } from "lucide-react";

import { formatBowlingRule } from "@/lib/cricket/bowling";
import { playingXI } from "@/lib/cricket/replay";
import { startProblem, type Config, type Teams } from "@/lib/cricket/types";

import { RoleBadge, SectionTitle } from "./parts";

export function RematchSetup({
  teams,
  config,
  onBack,
  onEditTeams,
  onEditRules,
  onConfirm,
}: {
  teams: Teams;
  config: Config;
  onBack: () => void;
  onEditTeams: () => void;
  onEditRules: () => void;
  onConfirm: () => void;
}) {
  const problem = startProblem(teams);
  const pickedA = playingXI(teams.a).length;
  const pickedB = playingXI(teams.b).length;
  const captainA = teams.a.players.find((p) => p.role === "c");
  const captainB = teams.b.players.find((p) => p.role === "c");

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-5 pb-16">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
          aria-label="Back to match"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="font-display text-2xl font-bold text-foreground">Start rematch</h1>
      </div>

      <div className="rounded-2xl bg-card p-4 ring-1 ring-border">
        <p className="text-sm font-semibold text-foreground">Any changes to teams or rules?</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Your previous squads (including C & VC) and match settings are loaded. Update anything below or start straight away.
        </p>
      </div>

      <div>
        <SectionTitle>Review before rematch</SectionTitle>
        <div className="overflow-hidden rounded-2xl bg-card ring-1 ring-border">
          <button
            type="button"
            onClick={onEditTeams}
            className="flex min-h-[68px] w-full items-center gap-3 border-b border-border px-4 py-2 text-left hover:bg-secondary/50"
          >
            <Users className="h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Teams and players</p>
              <p className="truncate text-xs text-muted-foreground">
                {teams.a.name} ({pickedA}) vs {teams.b.name} ({pickedB})
              </p>
              {captainA || captainB ? (
                <p className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {captainA ? (
                    <span className="inline-flex items-center">
                      {captainA.name}
                      <RoleBadge kind="c" />
                    </span>
                  ) : null}
                  {captainB ? (
                    <span className="inline-flex items-center">
                      {captainB.name}
                      <RoleBadge kind="c" />
                    </span>
                  ) : null}
                </p>
              ) : null}
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>

          <button
            type="button"
            onClick={onEditRules}
            className="flex min-h-[68px] w-full items-center gap-3 px-4 py-2 text-left hover:bg-secondary/50"
          >
            <SlidersHorizontal className="h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Match rules</p>
              <p className="truncate text-xs text-muted-foreground">
                {config.overs} overs · {config.playersPerTeam} a side · {formatBowlingRule(config)}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </div>
      </div>

      {problem ? <p className="text-xs text-destructive">{problem}</p> : null}

      <div className="grid grid-cols-2 gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[50px] rounded-xl bg-secondary px-4 text-sm font-semibold text-foreground hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={Boolean(problem)}
          onClick={onConfirm}
          className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
          Create rematch
        </button>
      </div>
    </div>
  );
}
