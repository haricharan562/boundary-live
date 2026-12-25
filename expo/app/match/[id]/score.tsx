import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Crease, EventFlash, ScoreBoard } from "@/components/cricket/Board";
import { LoadError, Skeleton } from "@/components/cricket/parts";
import { PickPlayer, StartInnings } from "@/components/cricket/Pickers";
import { ScorePad } from "@/components/cricket/ScorePad";
import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useNotice } from "@/components/cricket/Notice";
import { playingXI, yetToBat } from "@/lib/cricket/engine";
import { matchParts, useMatch } from "@/lib/data";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useScorer } from "@/lib/scoring";
import { useUser } from "@/lib/session";

import { OverSummaries } from "@/components/cricket/MatchExtras";
import { playerName } from "@/lib/cricket/engine";

export default function Score() {
  const { id, winner, choice } = useLocalSearchParams<{ id: string; winner?: "a" | "b"; choice?: "bat" | "bowl" }>();
  const { userId } = useUser();
  const insets = useSafeAreaInsets();
  const toast = useNotice();
  const { match, failed, reload } = useMatch(id, userId);
  const scorer = useScorer(match, (message) => toast.show({ message }));
  const [padHeight, setPadHeight] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);

  if (!match || !scorer.state) {
    return (
      <View className="flex-1 bg-background p-margin">
        {failed ? (
          <LoadError what="this match" onRetry={reload} />
        ) : (
          <View style={readable} className="gap-item">
            <Skeleton className="h-[180px] rounded-card" />
            <Skeleton className="h-[280px] rounded-card" />
          </View>
        )}
      </View>
    );
  }

  const { config, teams } = matchParts(match);
  const state = scorer.state;
  const inn = state.innings[state.innings.length - 1];
  const toRoom = () => router.replace({ pathname: "/match/[id]", params: { id: match.id } });

  if (!match.isOwner) {
    return (
      <View className="flex-1 items-center justify-center gap-inset bg-background p-margin">
        <Text className="text-center text-[17px] text-foreground">Only the person who created this match can score it.</Text>
        <Button onPress={toRoom}>Watch the match</Button>
      </View>
    );
  }

  const live = state.phase === "live" && !!inn;
  const scoring = live && !inn.needsBatter && !inn.needsBowler && !!inn.bowler && !!inn.striker;
  const undoWithToast = () => {
    if (scorer.undo()) toast.show({ message: "Last action undone" });
  };
  const endInnings = () => {
    if (scorer.push({ t: "end" })) {
      toast.show({ message: "Innings ended", action: { label: "Undo", onPress: () => scorer.undo() } });
    }
  };

  return (
    <View className="flex-1 bg-background">
      <HeaderActions
        actions={[
          {
            icon: "ellipsis.circle",
            label: "More",
            menu: [
              { label: "Full scorecard", icon: "list.bullet", onPress: toRoom },
              ...(live ? [{ label: "End innings now", icon: "xmark" as const, onPress: endInnings }] : []),
            ],
          },
        ]}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { padding: 20, gap: 16, paddingBottom: (scoring ? padHeight : insets.bottom) + 32 }]}
      >
        <ScoreBoard state={state} config={config} teams={teams} />
        {scorer.saveState === "failed" ? (
          <View className="flex-row items-center gap-item rounded-control bg-destructive/15 px-inset py-stack">
            <Text className="flex-1 text-[15px] text-foreground">Not saved yet. Followers see the last saved score.</Text>
            <Pressable accessibilityRole="button" onPress={scorer.retry} className="min-h-[44px] items-center justify-center px-3 active:opacity-60">
              <Text className="text-[15px] font-semibold text-primary">Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {state.phase === "setup" || state.phase === "break" ? (
          <StartInnings toss={winner && choice ? { winner, choice } : undefined} key={state.innings.length} state={state} config={config} teams={teams} onStart={(event) => scorer.push(event)} />
        ) : null}

        {live && inn.needsBatter ? (
          <PickPlayer
            title="Next batter"
            detail={`${inn.wickets} down. Who comes in?`}
            players={yetToBat(inn, config, teams[inn.batting])}
            onPick={(player) => scorer.push({ t: "batter", id: player })}
          />
        ) : null}
        {live && !inn.needsBatter && (inn.needsBowler || !inn.bowler) ? (
          <PickPlayer
            title={`Bowler for over ${inn.overs.length + 1}`}
            detail="The bowler of the last over can't bowl this one."
            players={playingXI(teams[inn.bowling]).filter((p) => p.id !== inn.lastOverBowler)}
            onPick={(player) => scorer.push({ t: "bowler", id: player })}
          />
        ) : null}
        {live && (inn.needsBatter || inn.needsBowler) ? (
          <View className="items-start">
            <Button variant="tinted" disabled={!scorer.canUndo} onPress={undoWithToast}>
              Undo last action
            </Button>
          </View>
        ) : null}

        {scoring ? (
          <View className="rounded-card bg-card p-inset">
            <Crease inn={inn} teams={teams} />
            {editing ? (
              [inn.striker, inn.nonStriker].map((from) =>
                from && editing === from ? (
                  <PickPlayer
                    key={from}
                    title={`Replace ${playerName(teams, from)}`}
                    detail="The new batter takes over this place and score."
                    players={yetToBat(inn, config, teams[inn.batting])}
                    onPick={(to) => {
                      scorer.push({ t: "replace", from, to });
                      setEditing(null);
                    }}
                  />
                ) : null,
              )
            ) : null}
            <View className="flex-row flex-wrap gap-stack pt-stack">
              {[inn.striker, inn.nonStriker].map((id) =>
                id ? (
                  <Button key={id} variant="ghost" onPress={() => setEditing(editing === id ? null : id)}>
                    {`Edit ${playerName(teams, id)}`}
                  </Button>
                ) : null,
              )}
            </View>
          </View>
        ) : null}

        {state.phase === "done" ? (
          <View className="gap-item">
            <Button className="min-h-[52px]" onPress={toRoom}>
              View full scorecard
            </Button>
            <Button
              variant="ghost"
              onPress={() => {
                if (scorer.undo()) toast.show({ message: "Last ball undone. The match is live again." });
              }}
            >
              Undo the last ball
            </Button>
          </View>
        ) : null}
        <OverSummaries state={state} teams={teams} />
      </ScrollView>

      {scoring ? (
        <View
          onLayout={(e) => setPadHeight(e.nativeEvent.layout.height)}
          className="absolute inset-x-0 bottom-0 border-t-hairline border-border bg-background px-margin pt-item"
          style={{ paddingBottom: insets.bottom + 8 }}
        >
          <View style={readable}>
            <ScorePad
              inn={inn}
              config={config}
              teams={teams}
              canUndo={scorer.canUndo}
              onBall={(event) => {
                const ok = scorer.push(event);
                if (ok && event.t === "ball" && (event.runs === 4 || event.runs === 6) && !event.wicket) success();
                return ok;
              }}
              onUndo={undoWithToast}
              onSwap={() => scorer.push({ t: "swap" })}
            />
          </View>
        </View>
      ) : null}
      <EventFlash state={state} />
    </View>
  );
}
