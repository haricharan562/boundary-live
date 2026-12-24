import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { ApiError, joinMatch } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { useUser } from "@/lib/session";

export default function Join() {
  useUser();
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();

  const submit = async () => {
    if (clean.length < 4 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { id } = await joinMatch({ code: clean });
      router.replace({ pathname: "/match/[id]", params: { id } });
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? "No match has that code. Check it and try again." : "Couldn't join right now. Try again.");
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        {...keyboardScrollProps}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 20, gap: 16 }]}
      >
        <Text className="text-[17px] text-foreground">Enter the room code the scorer shared. You'll see every ball as it's scored.</Text>
        <Input
          autoFocus
          value={code}
          onChangeText={setCode}
          placeholder="ROOM CODE"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          returnKeyType="go"
          onSubmitEditing={submit}
          accessibilityLabel="Room code"
          className="min-h-[64px] text-center font-display text-[34px] tracking-[6px]"
        />
        {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
        <View>
          <Button className="min-h-[52px]" disabled={clean.length < 4 || busy} onPress={submit}>
            {busy ? "Joining…" : "Watch match"}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
