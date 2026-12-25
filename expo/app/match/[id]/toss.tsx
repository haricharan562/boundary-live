import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { Chip, SectionTitle } from "@/components/cricket/parts";
import { matchParts, useMatch } from "@/lib/data";
import { useUser } from "@/lib/session";

export default function TossScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useUser();
  const { match } = useMatch(id, userId);
  const spin = useRef(new Animated.Value(0)).current;
  const [flipping, setFlipping] = useState(false);
  const [face, setFace] = useState<"Heads" | "Tails" | null>(null);

  const [caller, setCaller] = useState<"a" | "b" | null>(null);
  const [call, setCall] = useState<"Heads" | "Tails" | null>(null);

  if (!match) return <View className="flex-1 bg-background" />;
  const { teams } = matchParts(match);
  const winner = face === call ? (caller ?? "a") : caller === "a" ? "b" : "a";

  // The scorer picks who calls and what they call; the coin itself is fair.
  const flip = () => {
    const result = Math.random() < 0.5 ? "Heads" : "Tails";
    setFlipping(true);
    setFace(null);
    spin.setValue(0);
    Animated.timing(spin, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => {
      setFace(result);
      setFlipping(false);
    });
  };
  const choose = (choice: "bat" | "bowl") => router.replace({ pathname: "/match/[id]/score", params: { id: match.id, winner, choice } });

  return (
    <View className="flex-1 items-center justify-center gap-group bg-background p-margin">
      <View className="items-center gap-stack">
        <SectionTitle>Who is calling?</SectionTitle>
        <View className="flex-row gap-stack">
          {(["a", "b"] as const).map((key) => (
            <Chip key={key} label={teams[key].name} selected={caller === key} onPress={() => !flipping && !face && setCaller(key)} />
          ))}
        </View>
        <SectionTitle>Their call</SectionTitle>
        <View className="flex-row gap-stack">
          {(["Heads", "Tails"] as const).map((side) => (
            <Chip key={side} label={side} selected={call === side} onPress={() => !flipping && !face && setCall(side)} />
          ))}
        </View>
      </View>
      <Animated.View
        style={{
          width: 160,
          height: 160,
          borderRadius: 80,
          borderWidth: 8,
          borderColor: "#B8860B",
          backgroundColor: "#F5C542",
          alignItems: "center",
          justifyContent: "center",
          transform: [
            { translateY: spin.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -140, 0] }) },
            { rotateX: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "2160deg"] }) },
          ],
        }}
      >
        <Text className="font-display text-[34px] leading-[42px]" style={{ color: "#3B2A00" }}>{face ?? (flipping ? "•" : "TOSS")}</Text>
      </Animated.View>
      {face ? (
        <View className="items-center gap-inset">
          <Text className="text-center font-display-semi text-[22px] leading-[28px] text-foreground">{`${face}! ${teams[winner].name} won the toss`}</Text>
          <View className="flex-row gap-stack">
            <Button onPress={() => choose("bat")}>Bat first</Button>
            <Button onPress={() => choose("bowl")}>Bowl first</Button>
          </View>
        </View>
      ) : (
        <Button className="min-h-[52px]" disabled={flipping || !caller || !call} onPress={flip}>
          {flipping ? "Flipping…" : "Flip the coin"}
        </Button>
      )}
    </View>
  );
}
