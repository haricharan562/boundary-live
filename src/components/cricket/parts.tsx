import type { ButtonHTMLAttributes } from "react";

import { initials } from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

export function Wordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizeClass =
    size === "lg"
      ? "text-5xl leading-none tracking-wide"
      : size === "sm"
        ? "text-xl leading-none tracking-wide"
        : "text-2xl leading-none tracking-wide";
  return (
    <span className={cn("inline-flex items-baseline font-display font-bold select-none", sizeClass)} aria-label="CricPlay">
      <span className="text-foreground">CRIC</span>
      <span className="text-live">PLAY</span>
    </span>
  );
}

export function TeamBadge({ name, color, size = 36 }: { name: string; color: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] font-display font-bold text-foreground"
      style={{
        width: size,
        height: size,
        backgroundColor: `${color}2b`,
        borderColor: color,
        fontSize: Math.max(11, Math.round(size * 0.42)),
        lineHeight: 1,
      }}
    >
      {initials(name)}
    </span>
  );
}

export function BallPlate({ label, size = 30 }: { label: string; size?: number }) {
  const wicket = label.endsWith("W") && label !== "Wd";
  const six = label === "6";
  const four = label === "4";
  const extra = !wicket && /[A-Za-z]/.test(label);
  return (
    <span
      style={{ minWidth: size, height: size, paddingLeft: label.length > 2 ? 6 : 0, paddingRight: label.length > 2 ? 6 : 0 }}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-display text-sm font-bold leading-none tabular-nums",
        wicket
          ? "bg-destructive text-destructive-foreground"
          : six
            ? "bg-live/20 text-live"
            : four
              ? "bg-gold/20 text-gold"
              : extra
                ? "bg-muted text-foreground"
                : "bg-secondary text-foreground",
      )}
      aria-label={wicket ? "Wicket" : label === "•" ? "Dot ball" : label}
    >
      {label}
    </span>
  );
}

export function OverStrip({ labels, size = 30 }: { labels: string[]; size?: number }) {
  const legal = labels.filter((l) => !/^(Wd|Nb)/.test(l)).length;
  const empty = Math.max(0, 6 - legal);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {labels.map((label, i) => (
        <BallPlate key={`${i}-${label}`} label={label} size={size} />
      ))}
      {Array.from({ length: empty }, (_, i) => (
        <span
          key={`e-${i}`}
          style={{ width: size, height: size }}
          className="inline-block rounded-full border border-muted-foreground/35"
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-live/15 px-2 py-0.5 font-display text-[11px] font-semibold tracking-wider text-live">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-live animate-live-pulse" aria-hidden="true" />
        LIVE
      </span>
    );
  }
  const done = status === "completed";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 font-display text-[11px] font-semibold tracking-wider",
        done ? "bg-gold/15 text-gold" : "bg-secondary text-muted-foreground",
      )}
    >
      {done ? "RESULT" : "UPCOMING"}
    </span>
  );
}

export function SectionTitle({ children, className }: { children: string; className?: string }) {
  return (
    <h2 className={cn("mb-2 font-display text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase", className)}>
      {children}
    </h2>
  );
}

export function Chip({
  label,
  selected,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={Boolean(selected)}
      className={cn(
        "inline-flex min-h-[36px] min-w-[40px] items-center justify-center rounded-xl px-3 text-xs font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40",
        selected ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground hover:bg-muted",
        className,
      )}
      {...props}
    >
      {label}
    </button>
  );
}

export function RoleBadge({ kind }: { kind?: "c" | "vc" }) {
  if (!kind) return null;
  return (
    <span
      className={cn(
        "ml-1 inline-flex items-center rounded px-1 py-0.5 font-display text-[10px] font-bold leading-none tracking-wider uppercase",
        kind === "c" ? "bg-gold/20 text-gold" : "bg-primary/20 text-primary",
      )}
    >
      {kind}
    </span>
  );
}
