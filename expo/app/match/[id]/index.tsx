import { router, Stack, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Crease, EventFlash, ScoreBoard } from "@/components/cricket/Board";
import { LinkRow, LoadError, SectionTitle, Skeleton, StatusPill } from "@/components/cricket/parts";
import { CommentaryRow, commentaryItems, RecentOvers, Scorecard, type CommentaryItem } from "@/components/cricket/Scorecard";
import { HeaderActions, SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useNotice } from "@/components/cricket/Notice";
import { removeMatch } from "@/lib/api.gen";
import { playingXI, replay } from "@/lib/cricket/engine";
import { dateText, matchParts, useMatch, type Match } from "@/lib/data";
import { readable } from "@/lib/layout";
import { useUser } from "@/lib/session";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Tab = "live" | "scorecard" | "commentary";

/** The room code, set in the groups people read aloud, with a share button for the scorer. */
function RoomCode({ match }: { match: Match }) {
  const c = useThemeColors();
  const toast = useNotice();
  const spaced = `${match.code.slice(0, 3)} ${match.code.slice(3)}`;
  const share = async () => {
    try {
      await Share.share({ message: `Follow ${match.summary.a.name} vs ${match.summary.b.name} live on CricPlay. Room code: ${match.code}` });
    } catch {
      toast.show({ message: `Room code ${spaced}` });
    }
  };
  return (
    <View className="flex-row items-center gap-item rounded-card bg-card p-inset">
      <View className="flex-1">
        <Text className="text-[13px] text-muted-foreground">Room code</Text>
        <Text selectable accessibilityLabel={`Room code ${match.code.split("").join(" ")}`} className="font-display text-[34px] leading-[40px] tracking-[4px] text-foreground">
          {spaced}
        </Text>
        <Text className="text-[13px] text-muted-foreground">
          {match.isOwner ? "Anyone with this code can follow live. Only you can score." : "You're following this match."}
        </Text>
      </View>
      {match.isOwner ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share room code"
          onPress={share}
          className="min-h-[48px] min-w-[48px] items-center justify-center rounded-control bg-secondary active:bg-muted"
        >
          <SymbolView {...symbolProps("square.and.arrow.up")} size={22} tintColor={c.foreground} />
        </Pressable>
      ) : null}
    </View>
  );
}

import { Highlights, OverSummaries } from "@/components/cricket/MatchExtras";

import { startProblem, tossText } from "@/lib/cricket/engine";

export default function MatchRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useUser();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const toast = useNotice();
  const { match, failed, reload } = useMatch(id, userId, 15000);
  const [tab, setTab] = useState<Tab>("live");
  const [refreshing, setRefreshing] = useState(false);

  const state = useMemo(() => {
    if (!match) return null;
    const { config, teams, events } = matchParts(match);
    return replay(config, teams, events);
  }, [match]);
  const lines = useMemo<CommentaryItem[]>(() => (state && tab === "commentary" ? commentaryItems(state) : []), [state, tab]);

  if (!match || !state) {
    return (
      <View className="flex-1 bg-background p-margin">
        <Stack.Screen options={{ title: "Match" }} />
        {failed ? (
          <LoadError what="this match" onRetry={reload} />
        ) : (
          <View style={readable} className="gap-item">
            <Skeleton className="h-[180px] rounded-card" />
            <Skeleton className="h-[90px] rounded-card" />
            <Skeleton className="h-[200px] rounded-card" />
          </View>
        )}
      </View>
    );
  }

  const { config, teams } = matchParts(match);
  const inn = state.innings[state.innings.length - 1];
  const upcoming = state.phase === "setup";
  const picked = { a: playingXI(teams.a).length, b: playingXI(teams.b).length };
  const problem = startProblem(teams);
  const ready = !problem;
  const params = { id: match.id };

  const remove = async () => {
    try {
      await removeMatch({ id: match.id });
      toast.show({ message: match.isOwner ? "Match deleted" : "Stopped following" });
      router.back();
    } catch {
      toast.show({ message: match.isOwner ? "Couldn't delete the match. Try again." : "Couldn't stop following. Try again." });
    }
  };

  const header = (
    <View className="gap-inset pb-inset">
      <View className="flex-row items-center gap-stack">
        <StatusPill status={match.status} />
        <Text className="flex-1 text-[13px] text-muted-foreground">{[match.tournament, match.title].filter(Boolean).join(" · ")}</Text>
        <Text className="text-[13px] text-muted-foreground">{dateText(match.createdAt)}</Text>
      </View>
      <ScoreBoard state={state} config={config} teams={teams} />
      {state.toss ? <Text className="text-[13px] text-muted-foreground">{tossText(teams, state.toss)}</Text> : null}
      {match.status !== "completed" ? <RoomCode match={match} /> : null}

      {upcoming ? (
        match.isOwner ? (
          <View>
            <SectionTitle>Before the first ball</SectionTitle>
            <View className="overflow-hidden rounded-card bg-card">
              <LinkRow
                icon="person.2"
                title="Teams and players"
                detail={`${teams.a.name} ${picked.a} · ${teams.b.name} ${picked.b} in the playing side`}
                onPress={() => router.push({ pathname: "/match/[id]/teams", params })}
              />
              <LinkRow
                icon="slider.horizontal.3"
                title="Match rules"
                detail={`${config.overs} overs · ${config.playersPerTeam} a side`}
                onPress={() => router.push({ pathname: "/match/[id]/rules", params })}
                last
              />
            </View>
          </View>
        ) : (
          <Text className="text-[15px] text-muted-foreground">The match hasn't started. The score appears here as soon as the first ball is bowled.</Text>
        )
      ) : (
        <SegmentedControl<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { label: "Live", value: "live" },
            { label: "Scorecard", value: "scorecard" },
            { label: "Commentary", value: "commentary" },
          ]}
        />
      )}

      {!upcoming && tab === "live" && inn ? (
        <View className="gap-group">
          {state.phase === "live" ? (
            <View className="rounded-card bg-card p-inset">
              <Crease inn={inn} teams={teams} />
            </View>
          ) : null}
          <RecentOvers inn={inn} teams={teams} />
        </View>
      ) : null}
      {!upcoming && tab === "live" ? <OverSummaries state={state} teams={teams} /> : null}
      {!upcoming && tab === "scorecard" ? <Scorecard state={state} config={config} teams={teams} /> : null}
      {!upcoming && tab === "scorecard" ? <Highlights state={state} teams={teams} /> : null}
      {!upcoming && tab === "commentary" && lines.length === 0 ? (
        <Text className="text-[15px] text-muted-foreground">Commentary starts with the first ball.</Text>
      ) : null}
    </View>
  );

  const canScore = match.isOwner && state.phase !== "done";

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: match.title || "Match" }} />
      <HeaderActions
        actions={[
          {
            icon: "ellipsis.circle",
            label: "More",
            menu: [{ label: match.isOwner ? "Delete match" : "Stop following", icon: "trash", destructive: true, onPress: remove }],
          },
        ]}
      />
      <FlatList
        data={lines}
        keyExtractor={(line) => line.key}
        renderItem={({ item }) => <CommentaryRow item={item} />}
        ListHeaderComponent={header}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={c.mutedForeground}
            onRefresh={async () => {
              setRefreshing(true);
              await reload();
              setRefreshing(false);
            }}
          />
        }
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + (canScore ? 120 : 32) }]}
      />
      {canScore ? (
        <View className="absolute inset-x-0 bottom-0 border-t-hairline border-border bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
          <View style={readable} className="gap-stack">
            {upcoming && !ready ? (
              <Text className="text-center text-[13px] text-muted-foreground">{problem}</Text>
            ) : null}
            <Button
              className="min-h-[52px]"
              disabled={upcoming && !ready}
              onPress={() => router.push({ pathname: upcoming ? "/match/[id]/toss" : "/match/[id]/score", params })}
            >
              {upcoming ? "Start scoring" : state.phase === "break" ? "Start second innings" : "Continue scoring"}
            </Button>
          </View>
        </View>
      ) : null}
      <EventFlash state={state} bright={!match.isOwner} />
    </View>
  );
}
