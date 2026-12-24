import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar, SectionTitle } from "@/components/cricket/parts";
import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useNotice } from "@/components/cricket/Notice";
import { getMe, updateMe } from "@/lib/api.gen";
import { restoreAppearance, setAppearance, type Appearance } from "@/lib/appearance";
import { useMatches } from "@/lib/data";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { useUser } from "@/lib/session";
import { signOut } from "@/lib/supabase-auth";

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <View className="flex-1">
      <Text style={{ fontVariant: ["tabular-nums"] }} className="font-display text-[34px] leading-[40px] text-foreground">
        {String(value)}
      </Text>
      <Text className="text-[13px] text-muted-foreground">{label}</Text>
    </View>
  );
}

export default function Profile() {
  const { userId, email, name: googleName, avatarUrl: googleAvatar } = useUser();
  const insets = useSafeAreaInsets();
  const toast = useNotice();
  const { matches } = useMatches(userId);
  const [saved, setSaved] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [appearance, setLocalAppearance] = useState<Appearance>("system");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    restoreAppearance().then(setLocalAppearance);
  }, []);
  useEffect(() => {
    if (!userId) return;
    getMe()
      .then((me) => {
        const display = me.displayName || googleName;
        setSaved(display);
        setName(display);
        setAvatar(me.avatarUrl);
      })
      .catch(() => {
        setSaved(googleName);
        setName(googleName);
      });
  }, [userId, googleName]);

  const mine = (matches ?? []).filter((m) => m.isOwner);
  const dirty = saved !== null && name.trim().length > 0 && name.trim() !== saved;

  const save = async () => {
    setBusy(true);
    try {
      const me = await updateMe({ displayName: name.trim() });
      setSaved(me.displayName);
      setName(me.displayName);
      toast.show({ message: "Name saved" });
    } catch {
      toast.show({ message: "Couldn't save your name" });
    }
    setBusy(false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        {...keyboardScrollProps}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32, gap: 32 }]}
      >
        <View className="flex-row items-center gap-inset">
          <Avatar uri={avatar ?? googleAvatar} name={name || googleName} size={72} />
          <View className="flex-1">
            <Text className="font-display-semi text-[28px] leading-[34px] text-foreground">{saved ?? googleName}</Text>
            {email ? <Text className="text-[15px] text-muted-foreground">{email}</Text> : null}
          </View>
        </View>
        <View className="flex-row rounded-card bg-card p-inset">
          <Figure value={mine.length} label="Matches created" />
          <Figure value={mine.filter((m) => m.status === "completed").length} label="Completed" />
          <Figure value={(matches ?? []).filter((m) => !m.isOwner).length} label="Following" />
        </View>
        <View>
          <SectionTitle>Display name</SectionTitle>
          <View className="gap-item">
            <Input value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" accessibilityLabel="Display name" />
            {dirty ? (
              <Button disabled={busy} onPress={save}>
                {busy ? "Saving…" : "Save name"}
              </Button>
            ) : null}
          </View>
        </View>
        <View>
          <SectionTitle>Appearance</SectionTitle>
          <SegmentedControl<Appearance>
            value={appearance}
            onChange={(value) => {
              setLocalAppearance(value);
              setAppearance(value);
            }}
            options={[
              { label: "System", value: "system" },
              { label: "Light", value: "light" },
              { label: "Dark", value: "dark" },
            ]}
          />
        </View>
        <Button variant="tinted" onPress={() => signOut()}>
          Sign out
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
