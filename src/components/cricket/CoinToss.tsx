import { Crown, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { TeamKey, Teams, Toss } from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

import { Chip, SectionTitle } from "./parts";

export type CoinSide = "heads" | "tails";

export type TossDecision = {
  caller: TeamKey;
  call: CoinSide;
  result: CoinSide;
  winner: TeamKey;
  choice: "bat" | "bowl";
};

function fairCoinFlip(): CoinSide {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const buf = new Uint8Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 0) % 2 === 0 ? "heads" : "tails";
  }
  return Math.random() < 0.5 ? "heads" : "tails";
}

function sideLabel(side: CoinSide): string {
  return side === "heads" ? "Heads" : "Tails";
}

export function CoinToss({
  teams,
  onComplete,
}: {
  teams: Teams;
  onComplete: (toss: Toss, decision: TossDecision) => void;
}) {
  const [caller, setCaller] = useState<TeamKey>("a");
  const [call, setCall] = useState<CoinSide>("heads");
  const [flipping, setFlipping] = useState(false);
  const [flipId, setFlipId] = useState(0);
  const [pendingResult, setPendingResult] = useState<CoinSide | null>(null);
  const [result, setResult] = useState<CoinSide | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const flip = () => {
    if (flipping) return;
    const outcome = fairCoinFlip();
    setPendingResult(outcome);
    setResult(null);
    setFlipping(true);
    setFlipId((prev) => prev + 1);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setResult(outcome);
      setFlipping(false);
      timerRef.current = null;
    }, 1880);
  };

  const resetFlip = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setFlipping(false);
    setPendingResult(null);
    setResult(null);
  };

  const winner: TeamKey | null = result
    ? result === call
      ? caller
      : caller === "a"
        ? "b"
        : "a"
    : null;

  const coinAnimClass = flipping
    ? pendingResult === "tails"
      ? "animate-coin-tails"
      : "animate-coin-heads"
    : result === "tails"
      ? "[transform:rotateX(180deg)]"
      : "[transform:rotateX(0deg)]";

  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-secondary/40 p-4 ring-1 ring-border">
      <div className="flex flex-col gap-2">
        <SectionTitle className="mb-0">Who is calling?</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {(["a", "b"] as const).map((k) => (
            <button
              key={k}
              type="button"
              disabled={flipping}
              onClick={() => {
                setCaller(k);
                setResult(null);
              }}
              aria-pressed={caller === k}
              className={cn(
                "flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors disabled:opacity-50",
                caller === k
                  ? "bg-primary text-primary-foreground"
                  : "bg-card text-foreground ring-1 ring-border hover:bg-muted",
              )}
            >
              <span
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: teams[k].color }}
                aria-hidden="true"
              />
              <span className="truncate">{teams[k].name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <SectionTitle className="mb-0">{`${teams[caller].name}'s call`}</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {(["heads", "tails"] as const).map((side) => (
            <Chip
              key={side}
              label={sideLabel(side)}
              selected={call === side}
              disabled={flipping}
              onClick={() => {
                setCall(side);
                setResult(null);
              }}
            />
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-card px-3.5 py-2.5 text-center text-xs font-medium text-muted-foreground ring-1 ring-border">
        <span className="font-semibold text-foreground">{teams[caller].name}</span> selected{" "}
        <span className="font-semibold text-gold">{sideLabel(call)}</span>
        {" · "}
        <span className="font-semibold text-foreground">{teams[caller === "a" ? "b" : "a"].name}</span> gets{" "}
        <span className="font-semibold text-foreground">{sideLabel(call === "heads" ? "tails" : "heads")}</span>
      </div>

      <div className="coin-stage relative flex flex-col items-center justify-center pt-10 pb-4">
        <button
          key={flipId}
          type="button"
          disabled={flipping || Boolean(result)}
          className={cn(
            "coin-disc relative h-28 w-28 cursor-pointer select-none rounded-full bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:cursor-default",
            coinAnimClass,
          )}
          onClick={flip}
          aria-label={
            flipping
              ? "Coin flipping"
              : result
                ? `Coin landed on ${sideLabel(result)}`
                : "Flip the coin"
          }
        >
          {/* Heads face */}
          <span className="coin-face absolute inset-0 flex flex-col items-center justify-center rounded-full border-[5px] border-[#9e720a] bg-gradient-to-br from-[#ffe57f] via-[#f5c542] to-[#c79311] text-[#3a2600] shadow-[inset_0_2px_10px_rgba(255,255,255,0.65),0_10px_28px_rgba(0,0,0,0.4)]">
            <span className="flex h-[82px] w-[82px] flex-col items-center justify-center rounded-full border-2 border-dashed border-[#8a6006]/55">
              <Crown className="mb-0.5 h-5 w-5 stroke-[2.2]" />
              <span className="font-display text-xl font-bold leading-none tracking-[0.1em]">HEADS</span>
            </span>
          </span>

          {/* Tails face */}
          <span className="coin-face coin-face-back absolute inset-0 flex flex-col items-center justify-center rounded-full border-[5px] border-[#8c6409] bg-gradient-to-br from-[#f8d769] via-[#e3ab28] to-[#a9760c] text-[#3a2600] shadow-[inset_0_2px_10px_rgba(255,255,255,0.5),0_10px_28px_rgba(0,0,0,0.4)]">
            <span className="flex h-[82px] w-[82px] flex-col items-center justify-center rounded-full border-2 border-dashed border-[#7a5404]/55">
              <Sparkles className="mb-0.5 h-5 w-5 stroke-[2.2]" />
              <span className="font-display text-xl font-bold leading-none tracking-[0.1em]">TAILS</span>
            </span>
          </span>
        </button>

        <div
          key={`shadow-${flipId}`}
          className={cn(
            "mt-4 h-3 w-24 rounded-full bg-black/50 blur-sm",
            flipping ? "animate-coin-shadow" : "opacity-40",
          )}
          aria-hidden="true"
        />
      </div>

      {result && winner ? (
        <div className="flex flex-col gap-3 rounded-xl bg-card p-3.5 ring-1 ring-gold/50">
          <div className="text-center">
            <p className="font-display text-xs font-semibold tracking-[0.16em] text-gold uppercase">
              {`Coin landed on ${sideLabel(result)}`}
            </p>
            <p className="mt-0.5 font-display text-lg font-bold text-foreground">
              {`${teams[winner].name} won the toss!`}
            </p>
            <p className="text-xs text-muted-foreground">
              {`${teams[caller].name} called ${sideLabel(call)}${winner === caller ? " and guessed right." : "."}`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onComplete(
                  { winner, choice: "bat" },
                  { caller, call, result, winner, choice: "bat" },
                )
              }
              className="min-h-[44px] rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Bat first
            </button>
            <button
              type="button"
              onClick={() =>
                onComplete(
                  { winner, choice: "bowl" },
                  { caller, call, result, winner, choice: "bowl" },
                )
              }
              className="min-h-[44px] rounded-xl bg-secondary px-3 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Bowl first
            </button>
          </div>
          <button
            type="button"
            onClick={resetFlip}
            className="inline-flex items-center justify-center gap-1.5 self-center rounded-lg px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Flip again
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={flipping}
          onClick={flip}
          className="min-h-[46px] rounded-xl bg-gold px-4 text-sm font-bold text-gold-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {flipping ? "Flipping coin…" : "Flip the coin"}
        </button>
      )}
    </div>
  );
}
