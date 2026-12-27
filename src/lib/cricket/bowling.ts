// Pure helpers for per-bowler over limits configured before the toss.

import type { Config, InningsState } from "./types";

export type BowlingLimitConfig = {
  enabled: boolean;
  bowlerCount: number;
  maxOversPerBowler: number;
  topBowlersCount: number;
  otherMaxOversPerBowler: number;
};

/** Computes a balanced split for `overs` across `bowlerCount` bowlers given `maxOvers`. */
export function suggestOtherMaxOvers(overs: number, bowlerCount: number, maxOvers: number, topCount: number): number {
  const others = bowlerCount - topCount;
  if (others <= 0) return maxOvers;
  const remaining = Math.max(0, overs - topCount * maxOvers);
  return Math.max(1, Math.min(maxOvers, Math.ceil(remaining / others)));
}

/** Suggests how many bowlers can bowl `maxOvers` in an even distribution. */
export function suggestTopBowlersCount(overs: number, bowlerCount: number, maxOvers: number): number {
  if (bowlerCount <= 0 || maxOvers <= 0) return 0;
  const minOthers = Math.max(1, maxOvers - 1);
  if (bowlerCount * minOthers >= overs) {
    // e.g. 8 ov, 5 bowlers, max 3 -> 1 bowler can bowl 3, others bowl 2
    const extraOver = Math.floor((overs - bowlerCount) / Math.max(1, maxOvers - 1));
    return Math.max(1, Math.min(bowlerCount, Math.min(1, extraOver || 1)));
  }
  const extraNeeded = overs - bowlerCount * minOthers;
  return Math.max(1, Math.min(bowlerCount, extraNeeded));
}

export function getBowlingLimits(config: Config): BowlingLimitConfig {
  const bowlerCount = config.bowlerCount ?? 0;
  const maxOversPerBowler = config.maxOversPerBowler ?? 0;
  const enabled = bowlerCount > 0 && maxOversPerBowler > 0;
  const topBowlersCount = Math.max(1, Math.min(bowlerCount || 1, config.topBowlersCount ?? bowlerCount));
  const otherMaxOversPerBowler =
    topBowlersCount < bowlerCount
      ? Math.max(
          1,
          Math.min(
            maxOversPerBowler,
            config.otherMaxOversPerBowler ||
              suggestOtherMaxOvers(config.overs, bowlerCount, maxOversPerBowler, topBowlersCount),
          ),
        )
      : maxOversPerBowler;
  return { enabled, bowlerCount, maxOversPerBowler, topBowlersCount, otherMaxOversPerBowler };
}

export function formatBowlingRule(config: Config): string {
  const lim = getBowlingLimits(config);
  if (!lim.enabled) return "No custom bowler limit";
  if (lim.topBowlersCount >= lim.bowlerCount || lim.otherMaxOversPerBowler === lim.maxOversPerBowler) {
    return `${lim.bowlerCount} bowlers · max ${lim.maxOversPerBowler} over${lim.maxOversPerBowler === 1 ? "" : "s"} each`;
  }
  const others = lim.bowlerCount - lim.topBowlersCount;
  return `${lim.bowlerCount} bowlers · ${lim.topBowlersCount} can bowl ${lim.maxOversPerBowler} ov, other ${others} max ${lim.otherMaxOversPerBowler} ov each`;
}

export function bowlerCompletedOvers(inn: InningsState, bowlerId: string): number {
  const stat = inn.bowlers[bowlerId];
  return stat ? Math.floor(stat.balls / 6) : 0;
}

export type BowlerEligibility = {
  allowed: boolean;
  oversBowled: number;
  maxOvers: number | null;
  reason: string | null;
};

/** Evaluates whether a bowler can bowl the next over given match bowling limits. */
export function getBowlerEligibility(config: Config, inn: InningsState, bowlerId: string): BowlerEligibility {
  const oversBowled = bowlerCompletedOvers(inn, bowlerId);
  if (inn.needsBowler && bowlerId === inn.lastOverBowler) {
    return { allowed: false, oversBowled, maxOvers: null, reason: "Bowled last over" };
  }

  const lim = getBowlingLimits(config);
  if (!lim.enabled) {
    return { allowed: true, oversBowled, maxOvers: null, reason: null };
  }

  const alreadyBowled = Boolean(inn.bowlers[bowlerId] && (inn.bowlers[bowlerId]?.balls ?? 0) > 0);
  const bowlersUsed = inn.bowlingOrder.filter((id) => (inn.bowlers[id]?.balls ?? 0) > 0);

  if (!alreadyBowled && bowlersUsed.length >= lim.bowlerCount) {
    return {
      allowed: false,
      oversBowled,
      maxOvers: 0,
      reason: `Max ${lim.bowlerCount} bowlers reached`,
    };
  }

  if (lim.topBowlersCount >= lim.bowlerCount || lim.otherMaxOversPerBowler >= lim.maxOversPerBowler) {
    const allowed = oversBowled < lim.maxOversPerBowler;
    return {
      allowed,
      oversBowled,
      maxOvers: lim.maxOversPerBowler,
      reason: allowed ? null : `Max ${lim.maxOversPerBowler} ov reached`,
    };
  }

  // Count how many *other* bowlers have already exceeded the standard cap and claimed a top slot.
  const topSlotsTakenByOthers = bowlersUsed.filter(
    (id) => id !== bowlerId && bowlerCompletedOvers(inn, id) > lim.otherMaxOversPerBowler,
  ).length;

  const hasTopSlot = oversBowled > lim.otherMaxOversPerBowler || topSlotsTakenByOthers < lim.topBowlersCount;
  const maxOvers = hasTopSlot ? lim.maxOversPerBowler : lim.otherMaxOversPerBowler;
  const allowed = oversBowled < maxOvers;

  return {
    allowed,
    oversBowled,
    maxOvers,
    reason: allowed ? null : `Max ${maxOvers} ov reached`,
  };
}
