import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadError, Skeleton } from "@/components/cricket/parts";
import { FormatFields, RulesFields } from "@/components/cricket/RulesForm";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useNotice } from "@/components/cricket/Notice";
import { ApiError, updateMatchSetup } from "@/lib/api.gen";
import type { Config } from "@/lib/cricket/engine";
import { useMatch } from "@/lib/data";
import { readable } from "@/lib/layout";
import { useUser } from "@/lib/session";

export default function Rules() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useUser();
  const insets = useSafeAreaInsets();
  const toast = useNotice();
  const { match, failed, reload } = useMatch(id, userId);
  const [config, setConfig] = useState<Config | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The saved rules fill the form once; later refreshes never overwrite what is being edited.
  useEffect(() => {
    if (match) setConfig((prev) => prev ?? match.config);
  }, [match]);

  if (!match || !config) {
    return (
      <View className="flex-1 bg-background p-margin">
        {failed ? <LoadError what="the match rules" onRetry={reload} /> : <Skeleton className="h-[260px] rounded-card" />}
      </View>
    );
  }

  const locked = match.status !== "upcoming" || !match.isOwner;
  const changed = JSON.stringify(config) !== JSON.stringify(match.config);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await updateMatchSetup({ id: match.id, config: { ...config, powerplayOvers: Math.min(config.powerplayOvers, config.overs) } });
      toast.show({ message: "Rules saved" });
      router.back();
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 409
          ? "The match has started, so the rules can't change now."
          : "Couldn't save the rules. Check your connection and try again.",
      );
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 120, gap: 32 }]}
      >
        {locked ? (
          <Text className="text-[15px] text-muted-foreground">
            {match.isOwner ? "The match has started, so the rules are locked." : "Only the scorer can change the rules."}
          </Text>
        ) : null}
        <View pointerEvents={locked ? "none" : "auto"} className={locked ? "gap-group opacity-60" : "gap-group"}>
          <FormatFields config={config} onChange={setConfig} />
          <RulesFields config={config} onChange={setConfig} />
        </View>
      </ScrollView>
      {locked ? null : (
        <View className="absolute inset-x-0 bottom-0 border-t-hairline border-border bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
          <View style={readable} className="gap-stack">
            {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
            <Button className="min-h-[52px]" disabled={busy || !changed} onPress={save}>
              {busy ? "Saving…" : "Save rules"}
            </Button>
          </View>
        </View>
      )}
    </View>
  );
}
