import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState, useRef } from "react";
import { FlatList, Keyboard, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadError, SectionTitle, Skeleton, TeamBadge } from "@/components/cricket/parts";
import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useNotice } from "@/components/cricket/Notice";
import { ApiError, updateMatchSetup } from "@/lib/api.gen";
import type { Player, TeamKey, Teams } from "@/lib/cricket/engine";
import { newId, useMatch } from "@/lib/data";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { useUser } from "@/lib/session";
import { symbolProps } from "@/lib/symbols";
import { teamColors, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const MAX_PLAYERS = 30;

function PlayerRow({
  player,
  number,
  locked,
  onFocus,
  onName,
  onToggle,
  onRemove,
}: {
  player: Player;
  number: number;
  locked: boolean;
  onFocus: () => void;
  onName: (name: string) => void;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const c = useThemeColors();
  return (
    <View className="min-h-[56px] flex-row items-center gap-stack border-b-hairline border-border py-inline">
      <Text style={{ fontVariant: ["tabular-nums"] }} className="w-[24px] text-[15px] text-muted-foreground">
        {number}
      </Text>
      <Input onFocus={onFocus}
        value={player.name}
        onChangeText={onName}
        editable={!locked}
        maxLength={40}
        autoCapitalize="words"
        placeholder="Player name"
        accessibilityLabel={`Player ${number} name`}
        className="flex-1 bg-transparent px-0 text-[17px]"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={player.sub ? `${player.name} is a substitute. Move to the playing side` : `${player.name} is playing. Make substitute`}
        disabled={locked}
        onPress={onToggle}
        className={cn("min-h-[44px] min-w-[64px] items-center justify-center rounded-control px-3", player.sub ? "bg-secondary active:bg-muted" : "bg-primary/15 active:bg-primary/20")}
      >
        <Text className={cn("text-[13px] font-semibold", player.sub ? "text-muted-foreground" : "text-primary")}>{player.sub ? "Sub" : "Playing"}</Text>
      </Pressable>
      {locked ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${player.name}`}
          onPress={onRemove}
          className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
        >
          <SymbolView {...symbolProps("xmark")} size={18} tintColor={c.mutedForeground} />
        </Pressable>
      )}
    </View>
  );
}

import { startProblem } from "@/lib/cricket/engine";

import type { HostInstance } from "react-native";

export default function TeamsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useUser();
  const insets = useSafeAreaInsets();
  const toast = useNotice();
  const { match, failed, reload } = useMatch(id, userId);
  const [teams, setTeams] = useState<Teams | null>(null);
  const [side, setSide] = useState<TeamKey>("a");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const screenRef = useRef<HostInstance>(null);
  const listRef = useRef<FlatList<Player>>(null);
  // How much of this screen the keyboard hides; the list and Save button move up by that much.
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      screenRef.current?.measureInWindow((_x, y, _w, height) => setCovered(Math.max(0, y + height - e.endCoordinates.screenY)));
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => setCovered(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // The saved teams fill the form once; later refreshes never overwrite what is being edited.
  useEffect(() => {
    if (match) setTeams((prev) => prev ?? match.teams);
  }, [match]);

  if (!match || !teams) {
    return (
      <View className="flex-1 bg-background p-margin">
        {failed ? <LoadError what="the teams" onRetry={reload} /> : <Skeleton className="h-[260px] rounded-card" />}
      </View>
    );
  }

  const locked = match.status !== "upcoming" || !match.isOwner;
  const team = teams[side];
  const size = match.config.playersPerTeam;
  const playing = team.players.filter((p) => !p.sub).length;
  const changed = JSON.stringify(teams) !== JSON.stringify(match.teams);
  const setTeam = (next: Partial<Teams[TeamKey]>) => setTeams({ ...teams, [side]: { ...team, ...next } });
  const setPlayers = (players: Player[]) => setTeam({ players });

  const add = () => {
    const name = draft.trim();
    if (!name || team.players.length >= MAX_PLAYERS) return;
    // Once the playing side is full, the next names join as substitutes.
    setPlayers([...team.players, { id: newId(), name, sub: playing >= size }]);
    setDraft("");
  };

  const fill = () => {
    const players = [...team.players];
    let n = 1;
    while (players.filter((p) => !p.sub).length < size && players.length < MAX_PLAYERS) {
      const name = `Player ${n}`;
      n += 1;
      if (players.some((p) => p.name === name)) continue;
      players.push({ id: newId(), name, sub: false });
    }
    setPlayers(players);
  };

  const save = async () => {
    if (busy) return;
    const clean: Teams = {
      a: { ...teams.a, name: teams.a.name.trim() || "Team A", players: teams.a.players.filter((p) => p.name.trim()).map((p) => ({ ...p, name: p.name.trim() })) },
      b: { ...teams.b, name: teams.b.name.trim() || "Team B", players: teams.b.players.filter((p) => p.name.trim()).map((p) => ({ ...p, name: p.name.trim() })) },
    };
    setBusy(true);
    setError(null);
    try {
      await updateMatchSetup({ id: match.id, teams: clean });
      toast.show({ message: "Teams saved" });
      if (startProblem(clean)) router.back();
      else router.replace({ pathname: "/match/[id]/toss", params: { id: match.id } });
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409
          ? "The match has started, so the teams can't change now."
          : "Couldn't save the teams. Check your connection and try again.",
      );
      setBusy(false);
    }
  };

  const header = (
    <View className="gap-inset pb-stack">
      <SegmentedControl<TeamKey>
        value={side}
        onChange={setSide}
        options={[
          { label: teams.a.name || "Team A", value: "a" },
          { label: teams.b.name || "Team B", value: "b" },
        ]}
      />
      {locked ? (
        <Text className="text-[15px] text-muted-foreground">
          {match.isOwner ? "The match has started, so the teams are locked." : "Only the scorer can change the teams."}
        </Text>
      ) : null}
      <View className="flex-row items-center gap-item">
        <TeamBadge name={team.name || "Team"} color={team.color} size={56} />
        <Input
          value={team.name}
          onChangeText={(name) => setTeam({ name })}
          editable={!locked}
          maxLength={40}
          autoCapitalize="words"
          placeholder="Team name"
          accessibilityLabel="Team name"
          className="flex-1 font-display-semi text-[22px]"
        />
      </View>
      {locked ? null : (
        <View className="flex-row flex-wrap gap-stack" accessibilityRole="radiogroup" accessibilityLabel="Team colour">
          {teamColors.map((color) => (
            <Pressable
              key={color}
              accessibilityRole="radio"
              accessibilityLabel={`Colour ${color}`}
              accessibilityState={{ selected: team.color === color }}
              onPress={() => setTeam({ color })}
              className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-70"
            >
              <View
                style={{ backgroundColor: color, width: team.color === color ? 36 : 28, height: team.color === color ? 36 : 28, borderRadius: 18 }}
                className={team.color === color ? "border-2 border-foreground" : undefined}
              />
            </Pressable>
          ))}
        </View>
      )}
      <View className="pt-stack">
        <SectionTitle>Players</SectionTitle>
        <Text className="text-[13px] text-muted-foreground">{`${playing} of ${size} in the playing side · ${team.players.length - playing} substitute${team.players.length - playing === 1 ? "" : "s"}`}</Text>
      </View>
      {locked ? null : (
        <View className="flex-row items-center gap-stack">
          <Input
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={add}
            submitBehavior="submit"
            returnKeyType="done"
            maxLength={40}
            autoCapitalize="words"
            placeholder="Add a player"
            accessibilityLabel="New player name"
            className="flex-1"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add player"
            disabled={!draft.trim()}
            onPress={add}
            className={cn("min-h-[44px] items-center justify-center rounded-control bg-primary px-4 active:bg-primary/90", !draft.trim() && "opacity-50")}
          >
            <Text className="text-[15px] font-semibold text-primary-foreground">Add</Text>
          </Pressable>
        </View>
      )}
    </View>
  );

  return (
    <View ref={screenRef} collapsable={false} style={{ flex: 1, paddingBottom: covered }}>
      <View className="flex-1 bg-background">
        <FlatList
          {...keyboardScrollProps}
          automaticallyAdjustKeyboardInsets={false}
          ref={listRef}
          onScrollToIndexFailed={() => {}}
          data={team.players}
          keyExtractor={(p) => p.id}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 120 }]}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <View className="items-start gap-item py-inset">
              <Text className="text-[15px] text-muted-foreground">No players yet. Add names above, or fill the side and rename later.</Text>
            </View>
          }
          ListFooterComponent={
            !locked && playing < size ? (
              <View className="items-start pt-item">
                <Button variant="tinted" onPress={fill}>
                  {`Fill the side with Player 1 to ${size}`}
                </Button>
              </View>
            ) : undefined
          }
          renderItem={({ item, index }) => (
            <PlayerRow
              player={item}
              number={index + 1}
              locked={locked}
              onFocus={() => setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0.3 }), 300)}
              onName={(name) => setPlayers(team.players.map((p) => (p.id === item.id ? { ...p, name } : p)))}
              onToggle={() => setPlayers(team.players.map((p) => (p.id === item.id ? { ...p, sub: !p.sub } : p)))}
              onRemove={() => setPlayers(team.players.filter((p) => p.id !== item.id))}
            />
          )}
        />
        {locked ? null : (
          <View className="absolute inset-x-0 bottom-0 border-t-hairline border-border bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
            <View style={readable} className="gap-stack">
              {startProblem(teams) ? <Text className="text-[15px] text-gold">{startProblem(teams)}</Text> : null}
              {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
              <Button className="min-h-[52px]" disabled={busy || !changed} onPress={save}>
                {busy ? "Saving…" : "Save teams"}
              </Button>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
