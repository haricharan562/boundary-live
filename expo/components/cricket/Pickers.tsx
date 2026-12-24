import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { other, playingXI, type Config, type MatchEvent, type MatchState, type Player, type TeamKey, type Teams } from "@/lib/cricket/engine";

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
export function StartInnings({ state, teams, onStart }: { state: MatchState; config: Config; teams: Teams; onStart: (event: MatchEvent) => void }) {
  const first = state.innings[0];
  const fixed: TeamKey | null = first ? other(first.batting) : null;
  const [chosen, setChosen] = useState<TeamKey>("a");
  const batting = fixed ?? chosen;
  const [striker, setStriker] = useState<string | null>(null);
  const [nonStriker, setNonStriker] = useState<string | null>(null);
  const [bowler, setBowler] = useState<string | null>(null);
  const batters = playingXI(teams[batting]);
  const bowlers = playingXI(teams[other(batting)]);
  const ready = !!striker && !!nonStriker && !!bowler;

  const pickSide = (side: TeamKey) => {
    setChosen(side);
    setStriker(null);
    setNonStriker(null);
    setBowler(null);
  };

  return (
    <View className="gap-group">
      {fixed ? (
        <Text className="text-[17px] text-foreground">{`${teams[fixed].name} bat now, chasing ${state.target ?? 0}.`}</Text>
      ) : (
        <View>
          <SectionTitle>Batting first</SectionTitle>
          <View className="flex-row flex-wrap gap-stack">
            <Chip label={teams.a.name} selected={batting === "a"} onPress={() => pickSide("a")} />
            <Chip label={teams.b.name} selected={batting === "b"} onPress={() => pickSide("b")} />
          </View>
        </View>
      )}
      <Choice title="On strike" players={batters} value={striker} taken={nonStriker} onChange={setStriker} />
      <Choice title="Non-striker" players={batters} value={nonStriker} taken={striker} onChange={setNonStriker} />
      <Choice title={`Opening bowler · ${teams[other(batting)].name}`} players={bowlers} value={bowler} onChange={setBowler} />
      <Button
        className="min-h-[52px]"
        disabled={!ready}
        onPress={() => {
          if (striker && nonStriker && bowler) onStart({ t: "innings", batting, striker, nonStriker, bowler });
        }}
      >
        {fixed ? "Start second innings" : "Start the match"}
      </Button>
    </View>
  );
}
