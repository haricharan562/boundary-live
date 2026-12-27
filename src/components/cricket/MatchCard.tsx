import { Trophy } from "lucide-react";
import { useMemo } from "react";

import { mvp } from "@/lib/cricket/analytics";
import { replay } from "@/lib/cricket/replay";
import { dateTimeText, playerName } from "@/lib/cricket/types";
import type { LocalMatch } from "@/lib/cricket/store";
import { cn } from "@/lib/utils";

import { StatusPill, TeamBadge } from "./parts";

function TeamLine({
  name,
  color,
  score,
  overs,
  lead,
}: {
  name: string;
  color: string;
  score: string | null;
  overs: string | null;
  lead: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <TeamBadge name={name} color={color} size={26} />
      <span className="flex-1 truncate font-display text-[17px] font-semibold leading-tight text-foreground">
        {name}
      </span>
      {score ? (
        <span className="flex items-baseline gap-1">
          <span
            className={cn(
              "font-display text-[21px] font-bold leading-none tabular-nums",
              lead ? "text-live" : "text-foreground",
            )}
          >
            {score}
          </span>
          {overs ? <span className="text-[11px] tabular-nums text-muted-foreground">({overs})</span> : null}
        </span>
      ) : null}
    </div>
  );
}

export function MatchCard({ match, onOpen }: { match: LocalMatch; onOpen: (id: string) => void }) {
  const s = match.summary;
  const teamA = s.a ?? { name: match.teams.a.name, color: match.teams.a.color };
  const teamB = s.b ?? { name: match.teams.b.name, color: match.teams.b.color };
  const innings = Array.isArray(s.innings) ? s.innings : [];
  const getInn = (team: "a" | "b") => innings.find((i) => i.team === team);
  const innA = getInn("a");
  const innB = getInn("b");
  const batting = innings[innings.length - 1]?.team;
  const live = match.status === "live";
  const subtitle = [match.tournament, match.title].filter(Boolean).join(" · ");
  const line = s.line || `${match.config.overs} overs a side`;

  const matchMvp = useMemo(() => {
    if (match.status !== "completed") return null;
    return mvp(replay(match.config, match.teams, match.events));
  }, [match.status, match.config, match.teams, match.events]);

  return (
    <button
      type="button"
      onClick={() => onOpen(match.id)}
      className={cn(
        "flex w-full flex-col gap-2.5 rounded-2xl bg-card p-3.5 text-left transition-all hover:bg-card/85 active:scale-[0.995]",
        live ? "ring-1 ring-live/50" : "ring-1 ring-border",
      )}
    >
      <div className="flex items-center gap-2">
        <StatusPill status={match.status} />
        <span className="flex-1 truncate text-[11px] text-muted-foreground">{subtitle}</span>
        <span className="font-display text-[11px] font-semibold tracking-widest text-muted-foreground">
          {match.code.slice(0, 3)} {match.code.slice(3)}
        </span>
      </div>
      <TeamLine
        name={teamA.name}
        color={teamA.color}
        score={innA ? `${innA.runs}/${innA.wickets}` : null}
        overs={innA?.overs ?? null}
        lead={live && batting === "a"}
      />
      <TeamLine
        name={teamB.name}
        color={teamB.color}
        score={innB ? `${innB.runs}/${innB.wickets}` : null}
        overs={innB?.overs ?? null}
        lead={live && batting === "b"}
      />
      {matchMvp ? (
        <div className="flex items-center gap-1.5 rounded-xl bg-gold/12 px-2.5 py-1 text-[11px] font-semibold text-gold ring-1 ring-gold/30">
          <Trophy className="h-3 w-3 shrink-0" />
          <span className="truncate">
            MVP: {playerName(match.teams, matchMvp.id)} · {matchMvp.points} pts
          </span>
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-2.5 border-t border-border/60 pt-2">
        <span
          className={cn(
            "flex-1 truncate text-xs",
            match.status === "completed" ? "font-semibold text-gold" : "text-foreground/90",
          )}
        >
          {line}
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {match.isOwner ? dateTimeText(match.createdAt) : "Following"}
        </span>
      </div>
    </button>
  );
}
