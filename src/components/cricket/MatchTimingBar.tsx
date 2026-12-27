import { Clock } from "lucide-react";

import { dateTimeText, matchTiming, timeText, type MatchEvent } from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

export function MatchTimingBar({
  events,
  createdAt,
  updatedAt,
  done,
  compact = false,
  className,
}: {
  events: readonly MatchEvent[];
  createdAt: string;
  updatedAt: string;
  done: boolean;
  compact?: boolean;
  className?: string;
}) {
  const { created, firstBall, lastBall } = matchTiming(events, createdAt, updatedAt);
  const items: { label: string; value: string }[] = [
    { label: "Created", value: dateTimeText(created) },
    ...(firstBall ? [{ label: "First ball", value: timeText(firstBall) }] : []),
    ...(lastBall ? [{ label: done ? "Last ball" : "Latest ball", value: timeText(lastBall) }] : []),
  ].filter((item) => item.value.length > 0);

  if (items.length === 0) return null;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground",
        !compact && "rounded-xl bg-card px-3 py-2 ring-1 ring-border",
        className,
      )}
    >
      <Clock className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-baseline gap-1 tabular-nums">
          <span className="text-muted-foreground/80">{item.label}:</span>
          <span className="font-medium text-foreground">{item.value}</span>
        </span>
      ))}
    </div>
  );
}
