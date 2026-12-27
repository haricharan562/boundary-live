import { AlertCircle, CheckCircle2 } from "lucide-react";

import { playingXI } from "@/lib/cricket/replay";
import { startProblem, type Team, type Teams } from "@/lib/cricket/types";

import { RoleBadge, SectionTitle, TeamBadge } from "./parts";

function TeamPreviewCard({ team }: { team: Team }) {
  const playing = team.players.filter((p) => !p.sub);
  const subs = team.players.filter((p) => p.sub);
  const captain = team.players.find((p) => p.role === "c");
  const viceCaptain = team.players.find((p) => p.role === "vc");

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
      <div className="flex items-center gap-3">
        <TeamBadge name={team.name} color={team.color} size={34} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-lg font-bold leading-tight text-foreground">
            {team.name}
          </h3>
          <p className="text-[11px] text-muted-foreground">
            {playing.length} playing{subs.length > 0 ? ` · ${subs.length} sub${subs.length === 1 ? "" : "s"}` : ""}
          </p>
        </div>
      </div>

      {captain || viceCaptain ? (
        <div className="flex flex-wrap gap-2 rounded-xl bg-secondary/70 px-3 py-2 text-xs">
          {captain ? (
            <span className="inline-flex items-center font-semibold text-foreground">
              {captain.name}
              <RoleBadge kind="c" />
            </span>
          ) : null}
          {viceCaptain ? (
            <span className="inline-flex items-center font-semibold text-foreground">
              {viceCaptain.name}
              <RoleBadge kind="vc" />
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col">
        {playing.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">No playing players added.</p>
        ) : (
          playing.map((p, i) => (
            <div
              key={p.id}
              className="flex min-h-[38px] items-center justify-between gap-2 border-t border-border py-1.5 text-sm first:border-t-0"
            >
              <span className="flex items-center text-foreground">
                <span className="mr-2 w-5 text-xs tabular-nums text-muted-foreground">{i + 1}.</span>
                {p.name}
                <RoleBadge kind={p.role} />
              </span>
              <span className="text-xs font-medium text-primary">Playing</span>
            </div>
          ))
        )}
      </div>

      {subs.length > 0 ? (
        <div className="border-t border-border pt-2">
          <p className="mb-1 text-xs font-semibold text-muted-foreground">Substitutes</p>
          <div className="flex flex-wrap gap-1.5">
            {subs.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center rounded-lg bg-secondary px-2.5 py-1 text-xs text-foreground"
              >
                {p.name}
                <RoleBadge kind={p.role} />
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function TeamsPreview({
  teams,
  onEdit,
  onConfirm,
  confirmLabel = "Confirm teams",
}: {
  teams: Teams;
  onEdit: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
}) {
  const problem = startProblem(teams);
  const countA = playingXI(teams.a).length;
  const countB = playingXI(teams.b).length;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <SectionTitle>Squad preview</SectionTitle>
        <p className="text-xs text-muted-foreground">
          Review both playing squads, captains (C) and vice-captains (VC) before continuing.
        </p>
      </div>

      <div
        className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm ring-1 ${
          problem
            ? "bg-destructive/10 text-destructive ring-destructive/30"
            : "bg-primary/10 text-foreground ring-primary/30"
        }`}
      >
        {problem ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        )}
        <span>
          {problem ?? `Ready to play · ${countA} vs ${countB} players.`}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TeamPreviewCard team={teams.a} />
        <TeamPreviewCard team={teams.b} />
      </div>

      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={onEdit}
          className="min-h-[48px] rounded-xl bg-secondary px-4 text-sm font-semibold text-foreground hover:bg-muted"
        >
          Back to edit
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="min-h-[48px] rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
