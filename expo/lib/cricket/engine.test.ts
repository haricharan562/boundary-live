import { describe, expect, test } from "bun:test";

import {
  chase,
  battingFirst,
  compareRecords,
  startProblem,
  defaultConfig,
  economy,
  oversText,
  replay,
  runRate,
  strikeRate,
  type Config,
  type MatchEvent,
  type Teams,
} from "./engine";

const team = (prefix: string, n = 11) => ({
  name: prefix.toUpperCase(),
  color: "#000000",
  players: Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i + 1}`, name: `${prefix}${i + 1}`, sub: false })),
});
const teams: Teams = { a: team("a"), b: team("b") };
const config: Config = { ...defaultConfig, overs: 2 };
const start: MatchEvent = { t: "innings", batting: "a", striker: "a1", nonStriker: "a2", bowler: "b1" };
const ball = (runs: number, rest: Partial<Extract<MatchEvent, { t: "ball" }>> = {}): MatchEvent => ({ t: "ball", runs, ...rest });
const inn = (events: MatchEvent[], c: Config = config, t: Teams = teams) => {
  const s = replay(c, t, events);
  return { s, i: s.innings[s.innings.length - 1]! };
};

describe("regular balls", () => {
  test("runs go to the team, the batter and the bowler", () => {
    const { i } = inn([start, ball(4), ball(0), ball(6)]);
    expect(i.runs).toBe(10);
    expect(i.balls).toBe(3);
    expect(i.batters["a1"]).toMatchObject({ runs: 10, balls: 3, fours: 1, sixes: 1 });
    expect(i.bowlers["b1"]).toMatchObject({ runs: 10, balls: 3 });
  });

  test("an odd number of runs changes the striker", () => {
    expect(inn([start, ball(1)]).i.striker).toBe("a2");
    expect(inn([start, ball(2)]).i.striker).toBe("a1");
    expect(inn([start, ball(3)]).i.striker).toBe("a2");
  });

  test("the striker changes at the end of an over and a new bowler is needed", () => {
    const { i } = inn([start, ball(0), ball(0), ball(0), ball(0), ball(0), ball(0)]);
    expect(i.balls).toBe(6);
    expect(i.striker).toBe("a2");
    expect(i.needsBowler).toBe(true);
    expect(i.bowlers["b1"]!.maidens).toBe(1);
  });

  test("the same bowler cannot bowl two overs in a row, and no ball counts until one is chosen", () => {
    const over = [ball(1), ball(1), ball(1), ball(1), ball(1), ball(1)];
    const { i } = inn([start, ...over, { t: "bowler", id: "b1" }, ball(4)]);
    expect(i.balls).toBe(6);
    expect(i.runs).toBe(6);
    const ok = inn([start, ...over, { t: "bowler", id: "b2" }, ball(4)]).i;
    expect(ok.runs).toBe(10);
  });
});

describe("wides and no-balls", () => {
  test("a wide adds the penalty and is not a legal delivery", () => {
    const { i } = inn([start, ball(0, { extra: "wd" })]);
    expect(i.runs).toBe(1);
    expect(i.balls).toBe(0);
    expect(i.extras.wd).toBe(1);
    expect(i.batters["a1"]!.balls).toBe(0);
    expect(i.bowlers["b1"]).toMatchObject({ runs: 1, balls: 0, wides: 1 });
  });

  test("the wide penalty follows the match rules", () => {
    const { i } = inn([start, ball(0, { extra: "wd" })], { ...config, wideRuns: 2 });
    expect(i.runs).toBe(2);
  });

  test("a no-ball adds the penalty, bat runs go to the batter, and it is not a legal delivery", () => {
    const { i } = inn([start, ball(4, { extra: "nb" })]);
    expect(i.runs).toBe(5);
    expect(i.balls).toBe(0);
    expect(i.batters["a1"]).toMatchObject({ runs: 4, fours: 1 });
    expect(i.bowlers["b1"]!.runs).toBe(5);
    expect(i.freeHit).toBe(true);
  });

  test("an over needs six legal deliveries", () => {
    const { i } = inn([start, ball(0, { extra: "wd" }), ball(0, { extra: "nb" }), ball(0), ball(0), ball(0), ball(0), ball(0)]);
    expect(i.balls).toBe(5);
    expect(i.needsBowler).toBe(false);
  });

  test("on a free hit only a run out is a wicket; the free hit ends after a legal ball", () => {
    const nb = ball(0, { extra: "nb" });
    const bowled = ball(0, { wicket: { kind: "bowled", out: "a1" } });
    expect(inn([start, nb, bowled]).i.wickets).toBe(0);
    const after = inn([start, nb, ball(0), bowled]).i;
    expect(after.wickets).toBe(1);
    expect(inn([start, nb, ball(0, { wicket: { kind: "runout", out: "a1" } })]).i.wickets).toBe(1);
  });

  test("no free hit when the rule is off", () => {
    expect(inn([start, ball(0, { extra: "nb" })], { ...config, freeHit: false }).i.freeHit).toBe(false);
  });

  test("byes and leg-byes are legal balls that do not count against the batter or bowler", () => {
    const { i } = inn([start, ball(2, { extra: "b" }), ball(1, { extra: "lb" })]);
    expect(i.runs).toBe(3);
    expect(i.balls).toBe(2);
    expect(i.batters["a1"]!.runs).toBe(0);
    expect(i.bowlers["b1"]!.runs).toBe(0);
    expect(i.extras).toMatchObject({ b: 2, lb: 1 });
    expect(i.striker).toBe("a2");
  });
});

describe("wickets", () => {
  test("a wicket goes to the bowler and a new batter takes the striker's place", () => {
    const { i } = inn([start, ball(0, { wicket: { kind: "bowled", out: "a1" } })]);
    expect(i.wickets).toBe(1);
    expect(i.needsBatter).toBe(true);
    expect(i.bowlers["b1"]!.wickets).toBe(1);
    expect(i.fow[0]).toMatchObject({ wicket: 1, score: 0, batter: "a1", over: "0.1" });
    const next = inn([start, ball(0, { wicket: { kind: "bowled", out: "a1" } }), { t: "batter", id: "a3" }]).i;
    expect(next.striker).toBe("a3");
    expect(next.nonStriker).toBe("a2");
  });

  test("a run out is not credited to the bowler and can dismiss the non-striker", () => {
    const { i } = inn([start, ball(1, { wicket: { kind: "runout", out: "a1" } })]);
    expect(i.runs).toBe(1);
    expect(i.bowlers["b1"]!.wickets).toBe(0);
    expect(i.batters["a1"]!.out?.kind).toBe("runout");
    // They crossed for the single, so a2 faces and the new batter goes to the other end.
    expect(i.striker).toBe("a2");
    expect(i.nonStriker).toBe(null);
  });

  test("the partnership restarts after a wicket", () => {
    const { i } = inn([start, ball(4), ball(2), ball(0, { wicket: { kind: "caught", out: "a1" } }), { t: "batter", id: "a3" }, ball(1)]);
    expect(i.partnership).toEqual({ runs: 1, balls: 1 });
  });

  test("no ball is scored until the next batter is chosen", () => {
    const { i } = inn([start, ball(0, { wicket: { kind: "bowled", out: "a1" } }), ball(4)]);
    expect(i.runs).toBe(0);
  });
});

describe("innings and result", () => {
  const small: Teams = { a: team("a", 3), b: team("b", 3) };
  const c3: Config = { ...defaultConfig, overs: 1, playersPerTeam: 3 };

  test("the innings ends when the overs are bowled", () => {
    const s = replay(c3, small, [start, ball(1), ball(1), ball(1), ball(1), ball(1), ball(1)]);
    expect(s.phase).toBe("break");
    expect(s.target).toBe(7);
  });

  test("the innings ends when the side is all out", () => {
    const w = (out: string): MatchEvent => ball(0, { wicket: { kind: "bowled", out } });
    const s = replay(c3, small, [start, w("a1"), { t: "batter", id: "a3" }, w("a3")]);
    expect(s.innings[0]!.wickets).toBe(2);
    expect(s.phase).toBe("break");
  });

  test("with last man stands the final batter bats on alone", () => {
    const w = (out: string): MatchEvent => ball(0, { wicket: { kind: "bowled", out } });
    const s = replay({ ...c3, lastManStands: true }, small, [start, w("a1"), { t: "batter", id: "a3" }, w("a3"), ball(1)]);
    const i = s.innings[0]!;
    expect(s.phase).toBe("live");
    expect(i.striker).toBe("a2");
    expect(i.runs).toBe(1);
    expect(i.striker).toBe("a2");
  });

  test("the chasing side wins as soon as it passes the target", () => {
    const first = [start, ball(1), ball(1), ball(1), ball(1), ball(1), ball(1)];
    const second: MatchEvent[] = [{ t: "innings", batting: "b", striker: "b1", nonStriker: "b2", bowler: "a1" }, ball(6), ball(4)];
    const s = replay(c3, small, [...first, ...second]);
    expect(s.phase).toBe("done");
    expect(s.result).toBe("B won by 2 wickets");
  });

  test("the side batting first wins by runs, and equal scores tie", () => {
    const first = [start, ball(1), ball(1), ball(1), ball(1), ball(1), ball(1)];
    const open: MatchEvent = { t: "innings", batting: "b", striker: "b1", nonStriker: "b2", bowler: "a1" };
    const dots = [ball(0), ball(0), ball(0), ball(0), ball(0)];
    expect(replay(c3, small, [...first, open, ...dots, ball(2)]).result).toBe("A won by 4 runs");
    expect(replay(c3, small, [...first, open, ...dots, ball(6)]).result).toBe("Match tied");
  });

  test("required rate, runs and balls left during a chase", () => {
    const first = [start, ball(6), ball(6), ball(0), ball(0), ball(0), ball(0)];
    const s = replay(c3, small, [...first, { t: "innings", batting: "b", striker: "b1", nonStriker: "b2", bowler: "a1" }, ball(1)]);
    expect(chase(s, c3)).toEqual({ target: 13, runsNeeded: 12, ballsLeft: 5, requiredRate: (12 / 5) * 6 });
  });

  test("undo is removing the last event", () => {
    const events = [start, ball(4), ball(0, { extra: "wd" }), ball(0, { wicket: { kind: "bowled", out: "a1" } })];
    expect(inn(events.slice(0, -1)).i).toMatchObject({ runs: 5, wickets: 0, balls: 1 });
  });
});

describe("formulas", () => {
  test("overs come from legal deliveries, not decimals", () => {
    expect(oversText(22)).toBe("3.4");
    expect(oversText(24)).toBe("4.0");
  });
  test("strike rate = runs / balls x 100", () => {
    expect(strikeRate(30, 20)).toBe(150);
  });
  test("economy and run rate = runs / overs, with 3.3 overs as 3.5 overs", () => {
    expect(economy(21, 21)).toBe(6);
    expect(runRate(45, 30)).toBe(9);
  });
});

describe("resuming after an interrupted save", () => {
  const saved = [start, ball(4)];
  test("a saved record that is the start of ours lets the rest be sent on top", () => {
    expect(compareRecords([start, ball(4), ball(1)], saved)).toBe("ahead");
    expect(compareRecords([start, ball(4)], saved)).toBe("same");
  });
  test("the order of an event's fields does not matter", () => {
    const stored = [{ bowler: "b1", nonStriker: "a2", striker: "a1", batting: "a", t: "innings" } as MatchEvent];
    expect(compareRecords([start, ball(2)], stored)).toBe("ahead");
  });
  test("a saved record with a ball ours lacks, or a different ball, wins", () => {
    expect(compareRecords([start], saved)).toBe("diverged");
    expect(compareRecords([start, ball(6), ball(1)], saved)).toBe("diverged");
  });
});

describe("before the first ball", () => {
  test("both teams must field the same number of players", () => {
    const uneven: Teams = { a: team("a", 7), b: team("b", 6) };
    expect(startProblem(uneven)).toContain("same number of players");
    expect(replay(config, uneven, [start]).phase).toBe("setup");
    expect(startProblem({ a: team("a", 6), b: team("b", 6) })).toBeNull();
  });
  test("substitutes do not count towards the side", () => {
    const b = team("b", 7);
    b.players[6] = { id: "b7", name: "b7", sub: true };
    expect(startProblem({ a: team("a", 6), b })).toBeNull();
  });
  test("each team needs at least two players", () => {
    expect(startProblem({ a: team("a", 1), b: team("b", 1) })).toBe("Add at least two players to each team.");
  });
  test("the toss winner's choice decides who bats first", () => {
    expect(battingFirst({ winner: "a", choice: "bat" })).toBe("a");
    expect(battingFirst({ winner: "a", choice: "bowl" })).toBe("b");
    expect(battingFirst({ winner: "b", choice: "bowl" })).toBe("a");
    const wrong: MatchEvent = { ...start, toss: { winner: "a", choice: "bowl" } } as MatchEvent;
    expect(replay(config, teams, [wrong]).phase).toBe("setup");
    const right = replay(config, teams, [{ ...start, toss: { winner: "b", choice: "bowl" } } as MatchEvent]);
    expect(right.phase).toBe("live");
    expect(right.toss).toEqual({ winner: "b", choice: "bowl" });
  });
});
