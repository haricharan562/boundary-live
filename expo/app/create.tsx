import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SectionTitle } from "@/components/cricket/parts";
import { FormatFields } from "@/components/cricket/RulesForm";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { createMatch } from "@/lib/api.gen";
import { defaultConfig, type Config } from "@/lib/cricket/engine";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { useUser } from "@/lib/session";
import { teamColors } from "@/lib/theme";

export default function Create() {
  useUser();
  const insets = useSafeAreaInsets();
  const [tournament, setTournament] = useState("");
  const [title, setTitle] = useState("");
  const [teamA, setTeamA] = useState("");
  const [teamB, setTeamB] = useState("");
  const [config, setConfig] = useState<Config>(defaultConfig);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const a = teamA.trim() || "Team A";
  const b = teamB.trim() || "Team B";

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const match = await createMatch({
        tournament: tournament.trim(),
        title: title.trim() || `${a} vs ${b}`,
        teams: { a: { name: a, color: teamColors[0], players: [] }, b: { name: b, color: teamColors[1], players: [] } },
        config: { ...config, powerplayOvers: Math.min(config.powerplayOvers, config.overs) },
      });
      router.replace({ pathname: "/match/[id]", params: { id: match.id } });
    } catch {
      setError("Couldn't create the match. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        {...keyboardScrollProps}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32, gap: 32 }]}
      >
        <View>
          <SectionTitle>Match</SectionTitle>
          <View className="gap-item">
            <Input value={tournament} onChangeText={setTournament} placeholder="Tournament name (optional)" maxLength={60} accessibilityLabel="Tournament name" />
            <Input value={title} onChangeText={setTitle} placeholder={`Match title, e.g. Semi-final`} maxLength={60} accessibilityLabel="Match title" />
          </View>
        </View>
        <View>
          <SectionTitle>Teams</SectionTitle>
          <View className="gap-item">
            <Input value={teamA} onChangeText={setTeamA} placeholder="Team A name" maxLength={40} autoCapitalize="words" accessibilityLabel="Team A name" />
            <Input value={teamB} onChangeText={setTeamB} placeholder="Team B name" maxLength={40} autoCapitalize="words" accessibilityLabel="Team B name" />
          </View>
          <Text className="mt-stack text-[13px] text-muted-foreground">You add players and the full rules next, and can change them until the first ball.</Text>
        </View>
        <FormatFields config={config} onChange={setConfig} />
        <View className="gap-item">
          {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
          <Button className="min-h-[52px]" disabled={busy} onPress={submit}>
            {busy ? "Creating…" : "Create match room"}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
