import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

import { BallPlate } from "./parts";

const TICKER_BALLS = ["•", "1", "4", "W", "6"] as const;

export function SplashIntro({
  ready,
  onDone,
}: {
  ready: boolean;
  onDone: () => void;
}) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const minTimer = window.setTimeout(() => {
      setMinElapsed(true);
    }, 750);
    return () => window.clearTimeout(minTimer);
  }, []);

  useEffect(() => {
    if (!ready || !minElapsed || exiting) return;
    setExiting(true);
  }, [ready, minElapsed, exiting]);

  useEffect(() => {
    if (!exiting) return;
    const exitTimer = window.setTimeout(() => {
      onDone();
    }, 180);
    return () => window.clearTimeout(exitTimer);
  }, [exiting, onDone]);

  return (
    <button
      type="button"
      onClick={() => {
        if (ready && !exiting) setExiting(true);
      }}
      aria-label="CricPlay opening animation, click to continue"
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-background px-6 text-center outline-none",
        exiting ? "animate-intro-exit pointer-events-none" : "",
      )}
    >
      {/* Stadium spotlight glow */}
      <span
        aria-hidden="true"
        className="animate-intro-glow pointer-events-none absolute h-[420px] w-[420px] rounded-full bg-radial from-live/25 via-primary/12 to-transparent blur-3xl"
      />

      <div className="relative flex flex-col items-center gap-4">
        {/* Animated cricket ball emblem */}
        <span className="animate-intro-ball inline-flex h-14 w-14 items-center justify-center rounded-full bg-destructive/90 shadow-[0_8px_28px_rgba(0,0,0,0.45)] ring-2 ring-white/25">
          <svg
            viewBox="0 0 40 40"
            className="h-10 w-10 text-white/95"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M9 12c6.5 2.5 11.5 7.5 19 16"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="3 3.5"
            />
            <path
              d="M12 9c6.5 2.5 11.5 7.5 19 16"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="3 3.5"
            />
          </svg>
        </span>

        {/* Split kinetic wordmark */}
        <div className="flex items-baseline font-display text-5xl font-bold leading-none select-none sm:text-6xl">
          <span className="animate-intro-left text-foreground">CRIC</span>
          <span className="animate-intro-right text-live drop-shadow-[0_0_24px_rgba(163,230,53,0.45)]">
            PLAY
          </span>
        </div>

        {/* Crease line sweep */}
        <span
          aria-hidden="true"
          className="animate-intro-line block h-1 w-36 origin-center rounded-full bg-gradient-to-r from-transparent via-live to-transparent"
        />

        {/* Staggered over-strip ball ticker */}
        <div className="mt-1.5 flex items-center gap-2">
          {TICKER_BALLS.map((label, i) => (
            <span
              key={label}
              className="animate-intro-pop inline-flex"
              style={{ animationDelay: `${260 + i * 45}ms` }}
            >
              <BallPlate label={label} size={28} />
            </span>
          ))}
        </div>

        <p
          className="animate-intro-pop mt-1 text-[11px] font-medium tracking-[0.18em] text-muted-foreground uppercase"
          style={{ animationDelay: "480ms" }}
        >
          Live Cricket Scoring
        </p>
      </div>
    </button>
  );
}
