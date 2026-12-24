import { useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MatchCard } from "@/components/cricket/MatchCard";
import { LoadError, Skeleton } from "@/components/cricket/parts";
import { SegmentedControl } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { useMatches } from "@/lib/data";
import { readable } from "@/lib/layout";
import { useUser } from "@/lib/session";

type Filter = "all" | "live" | "upcoming" | "completed";

export default function History() {
  const { userId } = useUser();
  const insets = useSafeAreaInsets();
  const { matches, failed, reload } = useMatches(userId);
  const [filter, setFilter] = useState<Filter>("all");
  const shown = useMemo(() => (matches ?? []).filter((m) => filter === "all" || m.status === filter), [matches, filter]);

  return (
    <FlatList
      data={shown}
      keyExtractor={(m) => m.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32, gap: 12 }]}
      ListHeaderComponent={
        <View className="gap-inset pb-stack">
          <SegmentedControl<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { label: "All", value: "all" },
              { label: "Live", value: "live" },
              { label: "Upcoming", value: "upcoming" },
              { label: "Completed", value: "completed" },
            ]}
          />
          {failed && !matches ? <LoadError what="your matches" onRetry={reload} /> : null}
          {!matches && !failed ? (
            <View className="gap-item">
              <Skeleton className="h-[150px] rounded-card" />
              <Skeleton className="h-[150px] rounded-card" />
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        matches ? (
          <Text className="py-group text-center text-[15px] text-muted-foreground">
            {filter === "all" ? "Matches you create or follow are saved here." : `No ${filter} matches.`}
          </Text>
        ) : undefined
      }
      renderItem={({ item }) => <MatchCard match={item} />}
    />
  );
}
