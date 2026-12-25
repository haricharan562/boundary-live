import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { highlights, momentText, mvp, mvpRule, playerName, type MatchState, type Teams } from "@/lib/cricket/engine";

import { SectionTitle } from "./parts";

function Card({ title, lines }: { title: string; lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <View>
      <SectionTitle>{title}</SectionTitle>
      <View className="gap-stack rounded-card bg-card p-inset">
        {lines.map((line, i) => (
          <Text key={i} className="text-[15px] text-foreground">{line}</Text>
        ))}
      </View>
    </View>
  );
}

/** Over history under the live score, one card per team, including the over being bowled. */
export function OverSummaries({ state, teams }: { state: MatchState; teams: Teams }) {
  if (state.innings.length === 0) return null;
  return (
    <View className="gap-inset">
      {(["a", "b"] as const).map((key) => {
        const inn = state.innings.find((i) => i.batting === key);
        let runs = 0;
        let wickets = 0;
        const lines = (inn?.overs ?? []).map((o) => {
          runs += o.total;
          wickets += o.wickets;
          return `Over ${o.no} · ${playerName(teams, o.bowler)}: ${o.labels.join(" ")} = ${o.total} · Score ${runs}/${wickets}`;
        });
        if (inn && inn.thisOver.length > 0) {
          lines.push(`Over ${inn.overs.length + 1} (in progress): ${inn.thisOver.join(" ")} = ${inn.thisOverRuns} · Score ${inn.runs}/${inn.wickets}`);
        }
        if (lines.length === 0) lines.push(inn ? "No balls bowled yet" : "Yet to bat");
        return <Card key={key} title={`${teams[key].name.toUpperCase()} · OVER HISTORY`} lines={lines} />;
      })}
    </View>
  );
}

export function Highlights({ state, teams }: { state: MatchState; teams: Teams }) {
  const best = mvp(state);
  return (
    <View className="gap-inset">
      {best ? (
        <View>
          <Card
            title="PLAYER OF THE MATCH"
            lines={[`${playerName(teams, best.id)} · ${best.points} points · ${best.runs} runs, ${best.wickets} wickets`]}
          />
          <Text className="mt-stack text-[13px] text-muted-foreground">{mvpRule}</Text>
        </View>
      ) : null}
      {highlights(state).map((h, i) => (
        <Card
          key={i}
          title={`${teams[h.team].name.toUpperCase()} HIGHLIGHTS`}
          lines={[
            `${h.fours} fours, ${h.sixes} sixes`,
            ...(h.topScorer ? [`Top scorer: ${playerName(teams, h.topScorer.id)} ${h.topScorer.runs} (${h.topScorer.balls})`] : []),
            ...(h.bestBowler ? [`Best bowler: ${playerName(teams, h.bestBowler.id)} ${h.bestBowler.wickets}/${h.bestBowler.runs}`] : []),
            ...h.moments.map((m) => `${m.over}  ${momentText(teams, m)}`),
          ]}
        />
      ))}
    </View>
  );
}
