import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { battingFirst, other, playingXI, startProblem, type Config, type MatchEvent, type MatchState, type Player, type TeamKey, type Teams, type Toss } from "@/lib/cricket/engine";

import { Chip, SectionTitle } from "./parts";

/** One player from a list: the next batter, or the bowler for an over. */
export function PickPlayer({ title, detail, players, onPick }: { title: string; detail?: string; players: Player[]; onPick: (id: string) => void }) {
  return (
    <View className="gap-stack">
      <SectionTitle>{title}</SectionTitle>
      {detail ? <Text className="text-[13px] text-muted-foreground">{detail}</Text> : null}
      {players.length === 0 ? <Text className="text-[15px] text-muted-foreground">No one is left to pick.</Text> : null}
      <View className="flex-row flex-wrap gap-stack">
        {players.map((p) => (
          <Chip key={p.id} label={p.name} onPress={() => onPick(p.id)} />
        ))}
      </View>
    </View>
  );
}

function Choice({ title, players, value, taken, onChange }: { title: string; players: Player[]; value: string | null; taken?: string | null; onChange: (id: string) => void }) {
  return (
    <View>
      <SectionTitle>{title}</SectionTitle>
      <View className="flex-row flex-wrap gap-stack" accessibilityLabel={title}>
        {players.map((p) => (
          <Chip key={p.id} label={p.name} selected={value === p.id} disabled={taken === p.id} onPress={() => onChange(p.id)} />
        ))}
      </View>
    </View>
  );
}

/** Who bats first, the two openers and the opening bowler. */
export function StartInnings({ state, teams, onStart, toss: flipped }: { toss?: Toss; state: MatchState; config: Config; teams: Teams; onStart: (event: MatchEvent) => void }) {
  const first = state.innings[0];
  const fixed: TeamKey | null = first ? other(first.batting) : null;
  const [winner, setWinner] = useState<TeamKey | null>(flipped?.winner ?? null);
  const [choice, setChoice] = useState<Toss["choice"] | null>(flipped?.choice ?? null);
  const toss = winner && choice ? { winner, choice } : null;
  const batting = fixed ?? (toss ? battingFirst(toss) : "a");
  const problem = fixed ? null : startProblem(teams);
  const [striker, setStriker] = useState<string | null>(null);
  const [nonStriker, setNonStriker] = useState<string | null>(null);
  const [bowler, setBowler] = useState<string | null>(null);
  const batters = playingXI(teams[batting]);
  const bowlers = playingXI(teams[other(batting)]);
  const ready = !!striker && !!nonStriker && !!bowler && (!!fixed || !!toss) && !problem;

  const pickToss = (side: TeamKey | null, next: Toss["choice"] | null) => {
    setWinner(side);
    setChoice(next);
    setStriker(null);
    setNonStriker(null);
    setBowler(null);
  };

  return (
    <View className="gap-group">
      {fixed ? (
        <Text className="text-[17px] text-foreground">{`${teams[fixed].name} bat now, chasing ${state.target ?? 0}.`}</Text>
      ) : flipped ? (
        <Text className="text-[17px] text-foreground">{`${teams[flipped.winner].name} won the toss and chose to ${flipped.choice}. ${teams[batting].name} bat first.`}</Text>
      ) : (
        <View>
          <SectionTitle>Who won the toss?</SectionTitle>
          <View className="flex-row flex-wrap gap-stack">
            <Chip label={teams.a.name} selected={winner === "a"} onPress={() => pickToss("a", choice)} />
            <Chip label={teams.b.name} selected={winner === "b"} onPress={() => pickToss("b", choice)} />
          </View>
          <SectionTitle>They chose to</SectionTitle>
          <View className="flex-row flex-wrap gap-stack">
            <Chip label="Bat" selected={choice === "bat"} onPress={() => pickToss(winner, "bat")} />
            <Chip label="Bowl" selected={choice === "bowl"} onPress={() => pickToss(winner, "bowl")} />
          </View>
        </View>
      )}
      <Choice title="On strike" players={batters} value={striker} taken={nonStriker} onChange={setStriker} />
      <Choice title="Non-striker" players={batters} value={nonStriker} taken={striker} onChange={setNonStriker} />
      <Choice title={`Opening bowler · ${teams[other(batting)].name}`} players={bowlers} value={bowler} onChange={setBowler} />
      {problem ? <Text className="text-[15px] text-destructive">{problem}</Text> : null}
      <Button
        className="min-h-[52px]"
        disabled={!ready}
        onPress={() => {
          if (striker && nonStriker && bowler) onStart({ t: "innings", batting, striker, nonStriker, bowler, ...(!fixed && toss ? { toss } : {}) });
        }}
      >
        {fixed ? "Start second innings" : "Start the match"}
      </Button>
    </View>
  );
}
