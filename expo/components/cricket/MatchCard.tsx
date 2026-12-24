import { Link } from "expo-router";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { dateText, type MatchCardData } from "@/lib/data";
import { cn } from "@/lib/utils";

import { StatusPill, TeamBadge } from "./parts";

function TeamLine({ name, color, score, lead }: { name: string; color: string; score: string | null; lead: boolean }) {
  return (
    <View className="flex-row items-center gap-item">
      <TeamBadge name={name} color={color} size={32} />
      <Text className="flex-1 font-display-semi text-[22px] leading-[28px] text-foreground">{name}</Text>
      {score ? (
        <Text style={{ fontVariant: ["tabular-nums"] }} className={cn("font-display text-[28px] leading-[34px]", lead ? "text-live" : "text-foreground")}>
          {score}
        </Text>
      ) : null}
    </View>
  );
}

export function MatchCard({ match }: { match: MatchCardData }) {
  const s = match.summary;
  const score = (team: "a" | "b") => {
    const inn = s.innings.find((i) => i.team === team);
    return inn ? `${inn.runs}/${inn.wickets}` : null;
  };
  const batting = s.innings[s.innings.length - 1]?.team;
  const live = match.status === "live";
  return (
    <Link href={{ pathname: "/match/[id]", params: { id: match.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${s.a.name} versus ${s.b.name}, ${match.status}. ${s.line}`}
        className={cn("gap-item rounded-card bg-card p-inset active:opacity-80", live && "border-hairline border-live/50")}
      >
        <View className="flex-row items-center gap-stack">
          <StatusPill status={match.status} />
          <Text className="flex-1 text-[13px] text-muted-foreground">{[match.tournament, match.title].filter(Boolean).join(" · ")}</Text>
        </View>
        <TeamLine name={s.a.name} color={s.a.color} score={score("a")} lead={live && batting === "a"} />
        <TeamLine name={s.b.name} color={s.b.color} score={score("b")} lead={live && batting === "b"} />
        <View className="flex-row items-center justify-between gap-item">
          <Text className={cn("flex-1 text-[15px]", match.status === "completed" ? "font-semibold text-gold" : "text-foreground")}>{s.line}</Text>
          <Text className="text-[13px] text-muted-foreground">{match.isOwner ? dateText(match.createdAt) : "Following"}</Text>
        </View>
      </Pressable>
    </Link>
  );
}
