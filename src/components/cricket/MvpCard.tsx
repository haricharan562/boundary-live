import { Trophy } from "lucide-react";

import { mvp } from "@/lib/cricket/analytics";
import {
  mvpRule,
  oversText,
  playerDisplayName,
  type MatchState,
  type Teams,
} from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

import { TeamBadge } from "./parts";

export function MvpCard({
  state,
  teams,
  compact = false,
  className,
}: {
  state: MatchState;
  teams: Teams;
  compact?: boolean;
  className?: string;
}) {
  const best = mvp(state);
  if (!best) return null;
  const team = teams[best.team];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl bg-gradient-to-br from-gold/20 via-gold/10 to-card ring-1 ring-gold/50",
        compact ? "p-3" : "p-4",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "inline-flex shrink-0 items-center justify-center rounded-xl bg-gold/25 text-gold ring-1 ring-gold/40",
            compact ? "h-9 w-9" : "h-11 w-11",
          )}
        >
          <Trophy className={compact ? "h-4.5 w-4.5" : "h-5 w-5"} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-[11px] font-bold tracking-[0.14em] text-gold uppercase">
              MVP · Player of the match
            </span>
            <span className="shrink-0 rounded-full bg-gold/25 px-2 py-0.5 font-display text-[11px] font-bold tabular-nums text-gold">
              {best.points} pts
            </span>
          </div>

          <div className="mt-1 flex items-center gap-2">
            <TeamBadge name={team.name} color={team.color} size={compact ? 20 : 24} />
            <p className={cn("truncate font-display font-bold text-foreground", compact ? "text-base" : "text-lg")}>
              {playerDisplayName(teams, best.id)}
            </p>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
            <span className="rounded-lg bg-background/60 px-2 py-0.5 font-medium tabular-nums text-foreground">
              {team.name}
            </span>
            {best.runs > 0 || best.balls > 0 ? (
              <span className="rounded-lg bg-background/60 px-2 py-0.5 font-semibold tabular-nums text-foreground">
                Bat: {best.runs} ({best.balls})
              </span>
            ) : null}
            {best.bowled > 0 || best.wickets > 0 ? (
              <span className="rounded-lg bg-background/60 px-2 py-0.5 font-semibold tabular-nums text-foreground">
                Bowl: {best.wickets}/{best.conceded} ({oversText(best.bowled)})
              </span>
            ) : null}
          </div>

          {!compact ? (
            <p className="mt-2 text-[11px] text-muted-foreground">{mvpRule}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
