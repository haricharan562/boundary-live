import { Link, router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GoogleButton } from "@/components/cricket/GoogleButton";
import { MatchCard } from "@/components/cricket/MatchCard";
import { Avatar, LoadError, OverStrip, SectionTitle, Skeleton } from "@/components/cricket/parts";
import { Text } from "@/components/ui/Text";
import { lovable, NativeSignInError } from "@/integrations/lovable";
import { useMatches, type MatchCardData } from "@/lib/data";
import { isBackendAvailable } from "@/lib/lovable-api";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { useUser } from "@/lib/session";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/integrations/supabase/client";
import { signOut } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

function Wordmark({ size = 56 }: { size?: number }) {
  return (
    <View className="flex-row items-baseline" accessibilityRole="header" accessibilityLabel="CricPlay">
      <Text className="font-display text-foreground" style={{ fontSize: size, lineHeight: size * 1.18, letterSpacing: 1 }}>
        CRIC
      </Text>
      <Text className="font-display text-live" style={{ fontSize: size, lineHeight: size * 1.18, letterSpacing: 1 }}>
        PLAY
      </Text>
    </View>
  );
}

function Splash() {
  const reduce = useReduceMotion();
  return (
    <View className="flex-1 items-center justify-center gap-inset bg-background">
      <Animated.View entering={reduce ? undefined : FadeInDown.duration(1500)}>
        <Wordmark size={64} />
      </Animated.View>
      <OverStrip labels={["•", "1", "4"]} size={28} />
    </View>
  );
}

function SignIn() {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onGoogle = async () => {
    setBusy(true);
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google");
    setBusy(false);
    if (!result.error) return;
    if (result.error instanceof NativeSignInError && result.error.code === "cancelled") return;
    setError("Sign-in didn't go through. Please try again.");
  };
  const onSkip = async () => {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInAnonymously();
    setBusy(false);
    if (error) setError("Couldn't continue as a guest. Please try again or log in.");
  };
  return (
    <View className="flex-1 bg-background px-margin" style={{ paddingTop: insets.top + 48, paddingBottom: insets.bottom + 20 }}>
      <View style={readable} className="flex-1">
        <View className="flex-1 justify-center gap-inset">
          <Wordmark size={72} />
          <Text className="font-display-semi text-[28px] leading-[34px] text-foreground">
            Score the match. Share the code. Everyone follows live.
          </Text>
          <View className="gap-stack pt-inset">
            <OverStrip labels={["1", "•", "4", "W", "6"]} />
            <Text className="text-[15px] text-muted-foreground">For street games, college tournaments and club fixtures.</Text>
          </View>
        </View>
        <View className="gap-item">
          {error ? <Text className="text-center text-[15px] text-destructive">{error}</Text> : null}
          <GoogleButton onPress={onGoogle} busy={busy} />
          <Button variant="ghost" disabled={busy} onPress={onSkip}>
            Skip
          </Button>
          <Text className="text-center text-[13px] text-muted-foreground">Your matches are saved to your account.</Text>
        </View>
      </View>
    </View>
  );
}

type Row = { kind: "title"; title: string; key: string } | { kind: "match"; match: MatchCardData; key: string } | { kind: "more"; key: string };

function Matches({ userId, name, avatarUrl }: { userId: string; name: string; avatarUrl: string | null }) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const { matches, failed, reload } = useMatches(userId);
  const [refreshing, setRefreshing] = useState(false);

  const rows = useMemo<Row[]>(() => {
    if (!matches) return [];
    const out: Row[] = [];
    const add = (title: string, list: MatchCardData[]) => {
      if (list.length === 0) return;
      out.push({ kind: "title", title, key: `t-${title}` });
      for (const match of list) out.push({ kind: "match", match, key: match.id });
    };
    add("Live now", matches.filter((m) => m.status === "live"));
    add("Upcoming", matches.filter((m) => m.status === "upcoming"));
    const done = matches.filter((m) => m.status === "completed");
    add("Match history", done);
    if (matches.length > 0) out.push({ kind: "more", key: "more" });
    return out;
  }, [matches]);

  const header = (
    <View className="gap-inset pb-inset">
      <View className="flex-row items-center justify-between">
        <Wordmark size={28} />
        <Link href="/profile" asChild>
          <Pressable accessibilityRole="button" accessibilityLabel="Profile and settings" className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-70">
            <Avatar uri={avatarUrl} name={name} size={36} />
          </Pressable>
        </Link>
      </View>
      <View>
        <Text className="text-[15px] text-muted-foreground">{name ? `Hi ${name.split(" ")[0]}` : "Welcome"}</Text>
        <Text accessibilityRole="header" className="font-display text-[40px] leading-[48px] text-foreground">
          Matches
        </Text>
      </View>
      {!isBackendAvailable() ? (
        <Text className="text-[15px] text-muted-foreground">Matches can't be loaded in this preview.</Text>
      ) : failed && !matches ? (
        <LoadError what="your matches" onRetry={reload} />
      ) : !matches ? (
        <View className="gap-item">
          <Skeleton className="h-[150px] rounded-card" />
          <Skeleton className="h-[150px] rounded-card" />
        </View>
      ) : null}
    </View>
  );

  const empty =
    matches && matches.length === 0 ? (
      <View className="items-start gap-item rounded-card bg-card p-inset">
        <OverStrip labels={[]} />
        <Text className="font-display-semi text-[22px] leading-[28px] text-foreground">No matches yet</Text>
        <Text className="text-[15px] text-muted-foreground">
          Matches you score and matches you follow with a room code show up here.
        </Text>
      </View>
    ) : undefined;

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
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
        contentContainerStyle={[readable, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 120, paddingHorizontal: 20 }]}
        renderItem={({ item }) => {
          if (item.kind === "title") {
            return (
              <View className="pt-inset">
                <SectionTitle>{item.title}</SectionTitle>
              </View>
            );
          }
          if (item.kind === "more") {
            return (
              <Link href="/history" asChild>
                <Pressable accessibilityRole="button" className="mt-stack min-h-[44px] flex-row items-center justify-center gap-inline active:opacity-70">
                  <Text className="text-[15px] font-semibold text-primary">Filter all matches</Text>
                  <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.primary} />
                </Pressable>
              </Link>
            );
          }
          return (
            <View className="pb-item">
              <MatchCard match={item.match} />
            </View>
          );
        }}
      />
      <View
        className="absolute inset-x-0 bottom-0 border-t-hairline border-border bg-background px-margin pt-item"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <View style={readable} className="flex-row gap-item">
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/join")}
            className="min-h-[52px] flex-1 flex-row items-center justify-center gap-stack rounded-control bg-secondary active:bg-muted"
          >
            <SymbolView {...symbolProps("qrcode", { android: "tag" })} size={20} tintColor={c.foreground} />
            <Text className="text-[17px] font-semibold text-foreground">Join with code</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/create")}
            className="min-h-[52px] flex-1 flex-row items-center justify-center gap-stack rounded-control bg-primary active:bg-primary/90"
          >
            <SymbolView {...symbolProps("plus")} size={20} tintColor={c.primaryForeground} />
            <Text className="text-[17px] font-semibold text-primary-foreground">New match</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** A guest can only follow a match with its room code. */
function Guest() {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background px-margin" style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }}>
      <View style={readable} className="flex-1">
        <View className="flex-row items-center justify-between">
          <Wordmark size={28} />
          <Button variant="tinted" onPress={() => signOut()}>
            Log in
          </Button>
        </View>
        <View className="flex-1 justify-center gap-inset">
          <Text className="text-center text-[17px] text-foreground">Watch a match live with the scorer's room code.</Text>
          <Button className="min-h-[52px]" onPress={() => router.push("/join")}>
            Join with code
          </Button>
        </View>
      </View>
    </View>
  );
}

export default function Home() {
  const { loading, userId, name, avatarUrl, isGuest } = useUser({ required: false });
  // The wordmark stays up for a beat so the launch reads as one moment, not a flicker.
  const [held, setHeld] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setHeld(false), 2500);
    return () => clearTimeout(timer);
  }, []);
  if (loading || held) return <Splash />;
  if (!userId) return <SignIn />;
  if (isGuest) return <Guest />;
  return <Matches userId={userId} name={name} avatarUrl={avatarUrl} />;
}
