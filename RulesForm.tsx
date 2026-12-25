import { View } from "react-native";

import { Stepper, Toggle } from "@/components/native";
import { Text } from "@/components/ui/Text";
import type { Config } from "@/lib/cricket/engine";

import { Chip, SectionTitle } from "./parts";

const OVERS = [5, 6, 10, 15, 20];

/** Overs and side size: asked when a match is created and again on the rules screen. */
export function FormatFields({ config, onChange }: { config: Config; onChange: (next: Config) => void }) {
  const custom = !OVERS.includes(config.overs);
  return (
    <View className="gap-inset">
      <View>
        <SectionTitle>Overs a side</SectionTitle>
        <View className="flex-row flex-wrap gap-stack">
          {OVERS.map((n) => (
            <Chip key={n} label={String(n)} selected={config.overs === n} onPress={() => onChange({ ...config, overs: n })} />
          ))}
          <Chip label="Custom" selected={custom} onPress={() => onChange({ ...config, overs: custom ? config.overs : 8 })} />
        </View>
      </View>
      <View className="rounded-card bg-card px-inset py-stack">
        {custom ? (
          <Stepper label="Overs" value={config.overs} min={1} max={50} onChange={(overs) => onChange({ ...config, overs })} />
        ) : null}
        <Stepper
          label="Players a side"
          value={config.playersPerTeam}
          min={2}
          max={15}
          onChange={(playersPerTeam) => onChange({ ...config, playersPerTeam })}
        />
      </View>
    </View>
  );
}

export function RulesFields({ config, onChange }: { config: Config; onChange: (next: Config) => void }) {
  const set = <K extends keyof Config>(key: K, value: Config[K]) => onChange({ ...config, [key]: value });
  return (
    <View className="gap-inset">
      <View>
        <SectionTitle>Extras</SectionTitle>
        <View className="rounded-card bg-card px-inset py-stack">
          <Stepper label="Runs for a wide" value={config.wideRuns} min={0} max={5} onChange={(v) => set("wideRuns", v)} />
          <Toggle
            label="3 wides = 1 award"
            detail="Only every third wide scores the wide runs"
            value={config.wideEvery === 3}
            onChange={(v) => set("wideEvery", v ? 3 : 1)}
          />
          {config.wideEvery === 3 ? (
            <Toggle label="Restart wide count each over" value={config.wideCountPerOver} onChange={(v) => set("wideCountPerOver", v)} />
          ) : null}
          <Stepper label="Runs for a no-ball" value={config.noBallRuns} min={0} max={5} onChange={(v) => set("noBallRuns", v)} />
          <Toggle label="Free hit after a no-ball" value={config.freeHit} onChange={(v) => set("freeHit", v)} />
          <Toggle label="Byes" value={config.byes} onChange={(v) => set("byes", v)} />
          <Toggle label="Leg-byes" value={config.legByes} onChange={(v) => set("legByes", v)} />
        </View>
        <Text className="mt-stack text-[13px] text-muted-foreground">Wides and no-balls never count as one of the six balls in an over.</Text>
      </View>
      <View>
        <SectionTitle>Wickets</SectionTitle>
        <View className="rounded-card bg-card px-inset py-stack">
          <Toggle label="LBW" detail="Turn off for games without an umpire" value={config.lbw} onChange={(v) => set("lbw", v)} />
          <Toggle
            label="Last man stands"
            detail="The final batter bats on alone"
            value={config.lastManStands}
            onChange={(v) => set("lastManStands", v)}
          />
        </View>
      </View>
      <View>
        <SectionTitle>Powerplay</SectionTitle>
        <View className="rounded-card bg-card px-inset py-stack">
          <Stepper
            label="Powerplay overs"
            value={Math.min(config.powerplayOvers, config.overs)}
            min={0}
            max={config.overs}
            onChange={(v) => set("powerplayOvers", v)}
            format={(v) => (v === 0 ? "Off" : `${v}`)}
          />
        </View>
      </View>
    </View>
  );
}
