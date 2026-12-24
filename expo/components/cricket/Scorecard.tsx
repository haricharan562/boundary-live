import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import {
  bowlingStrikeRate,
  economy,
  fmt,
  oversText,
  playerName,
  playingXI,
  runRate,
  strikeRate,
  wicketLabels,
  type BatterStat,
  type Config,
  type InningsState,
  type MatchState,
  type Teams,
} from "@/lib/cricket/engine";

import { HeadRow, StatRow } from "./Board";
import { BallPlate, SectionTitle, TeamBadge } from "./parts";

function howOut(b: BatterStat, teams: Teams, atCrease: boolean): string {
  if (!b.out) return atCrease ? "batting" : "not out";
  if (b.out.kind === "runout") return "run out";
  const bowler = playerName(teams, b.out.bowler);
  if (b.out.kind === "bowled") return `b ${bowler}`;
  if (b.out.kind === "lbw") return `lbw b ${bowler}`;
  if (b.out.kind === "caught") return `c & b ${bowler}`.replace("c & b", "c, b");
  return `${wicketLabels[b.out.kind].toLowerCase()} b ${bowler}`;
}

function Innings({ inn, config, teams, live }: { inn: InningsState; config: Config; teams: Teams; live: boolean }) {
  const team = teams[inn.batting];
  const extras = inn.extras.wd + inn.extras.nb + inn.extras.b + inn.extras.lb;
  const waiting = playingXI(team).filter((p) => !inn.batters[p.id]);
  return (
    <View className="gap-inset">
      <View className="flex-row items-center gap-stack">
        <TeamBadge name={team.name} color={team.color} size={32} />
        <Text className="flex-1 font-display-semi text-[22px] leading-[28px] text-foreground">{team.name}</Text>
        <Text className="font-display text-[28px] leading-[34px] text-live">{`${inn.runs}/${inn.wickets}`}</Text>
        <Text className="text-[13px] text-muted-foreground">{`(${oversText(inn.balls)})`}</Text>
      </View>
      <View className="rounded-card bg-card px-inset py-stack">
        <HeadRow first="Batting" cols={["R", "B", "4s", "6s", "SR"]} />
        {inn.battingOrder.map((id) => {
          const b = inn.batters[id];
          if (!b) return null;
          const atCrease = live && !inn.closed && (id === inn.striker || id === inn.nonStriker);
          return (
            <StatRow
              key={id}
              name={playerName(teams, id)}
              detail={howOut(b, teams, atCrease)}
              strong={!b.out}
              cols={[b.runs, b.balls, b.fours, b.sixes, fmt(strikeRate(b.runs, b.balls), 1)]}
            />
          );
        })}
        <View className="border-t-hairline border-border py-stack">
          <Text className="text-[15px] text-foreground">
            {`Extras ${extras}  `}
            <Text className="text-[13px] text-muted-foreground">{`(wd ${inn.extras.wd}, nb ${inn.extras.nb}, b ${inn.extras.b}, lb ${inn.extras.lb})`}</Text>
          </Text>
          <Text className="text-[15px] font-semibold text-foreground">
            {`Total ${inn.runs}/${inn.wickets} in ${oversText(inn.balls)} overs · run rate ${fmt(runRate(inn.runs, inn.balls))}`}
          </Text>
        </View>
        {waiting.length > 0 && !inn.closed ? (
          <Text className="pb-stack text-[13px] text-muted-foreground">{`Yet to bat: ${waiting.map((p) => p.name).join(", ")}`}</Text>
        ) : null}
      </View>
      <View className="rounded-card bg-card px-inset py-stack">
        <HeadRow first="Bowling" cols={["O", "M", "R", "W", "Econ"]} />
        {inn.bowlingOrder.map((id) => {
          const b = inn.bowlers[id];
          if (!b) return null;
          const sr = bowlingStrikeRate(b.balls, b.wickets);
          return (
            <StatRow
              key={id}
              name={playerName(teams, id)}
              detail={sr === null ? undefined : `Strike rate ${fmt(sr, 1)}`}
              cols={[oversText(b.balls), b.maidens, b.runs, b.wickets, fmt(economy(b.runs, b.balls), 1)]}
            />
          );
        })}
      </View>
      {inn.fow.length > 0 ? (
        <View className="rounded-card bg-card px-inset py-item">
          <Text className="mb-stack text-[13px] text-muted-foreground">Fall of wickets</Text>
          {inn.fow.map((f) => (
            <Text key={f.wicket} className="py-inline text-[15px] text-foreground">
              {`${f.score}/${f.wicket}  `}
              <Text className="text-[13px] text-muted-foreground">{`${playerName(teams, f.batter)}, ${f.over} ov`}</Text>
            </Text>
          ))}
        </View>
      ) : null}
      <Text className="text-[13px] text-muted-foreground">{`${config.overs} overs a side`}</Text>
    </View>
  );
}

export function Scorecard({ state, config, teams }: { state: MatchState; config: Config; teams: Teams }) {
  return (
    <View className="gap-group">
      {state.innings.map((inn, i) => (
        <Innings key={i} inn={inn} config={config} teams={teams} live={state.phase === "live" && i === state.innings.length - 1} />
      ))}
    </View>
  );
}

/** Ball-by-ball, newest first. */
export function Commentary({ state, teams, limit = 80 }: { state: MatchState; teams: Teams; limit?: number }) {
  const lines = state.innings
    .flatMap((inn, i) => inn.commentary.map((line) => ({ ...line, team: teams[inn.batting].name, key: `${i}-${line.over}-${line.text}` })))
    .reverse()
    .slice(0, limit);
  if (lines.length === 0) return <Text className="text-[15px] text-muted-foreground">Commentary starts with the first ball.</Text>;
  return (
    <View>
      {lines.map((line, i) => (
        <View key={`${line.key}-${i}`} className="flex-row items-center gap-item border-b-hairline border-border py-item">
          <Text style={{ fontVariant: ["tabular-nums"] }} className="w-[40px] font-display-semi text-[17px] leading-[22px] text-muted-foreground">
            {line.over}
          </Text>
          <BallPlate label={line.label} size={32} />
          <Text className="flex-1 text-[15px] text-foreground">{line.text}</Text>
        </View>
      ))}
    </View>
  );
}

export function RecentOvers({ inn, teams }: { inn: InningsState; teams: Teams }) {
  const overs = inn.overs.slice(-3).reverse();
  if (overs.length === 0) return null;
  return (
    <View>
      <SectionTitle>Recent overs</SectionTitle>
      <View className="gap-item">
        {overs.map((over) => (
          <View key={over.no} className="gap-stack">
            <Text className="text-[13px] text-muted-foreground">{`Over ${over.no} · ${playerName(teams, over.bowler)} · ${over.runs} run${over.runs === 1 ? "" : "s"}`}</Text>
            <View className="flex-row flex-wrap gap-stack">
              {over.labels.map((label, i) => (
                <BallPlate key={i} label={label} size={32} />
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
