import { Minus, Plus, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";

import { generateId } from "@/lib/cricket/store";
import {
  defaultConfig,
  playingXI,
  teamColors,
  type Config,
  type Player,
  type PlayerRole,
  type TeamKey,
  type Teams,
} from "@/lib/cricket/types";
import { cn } from "@/lib/utils";

import { BowlingLimitsFields } from "./BowlingLimits";
import { Chip, RoleBadge, SectionTitle } from "./parts";

const OVERS = [5, 6, 10, 15, 20];

function StepperRow({
  label,
  value,
  min,
  max,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <div className="flex min-h-[48px] items-center justify-between gap-3 border-b border-border py-2 last:border-b-0">
      <span className="text-sm text-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Decrease ${label}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-foreground hover:bg-muted disabled:opacity-40"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[36px] text-center font-display text-lg font-semibold tabular-nums text-foreground">
          {format ? format(value) : value}
        </span>
        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Increase ${label}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-foreground hover:bg-muted disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 border-b border-border py-2 last:border-b-0">
      <div className="flex-1">
        <p className="text-sm text-foreground">{label}</p>
        {detail ? <p className="text-xs text-muted-foreground">{detail}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
          value ? "bg-primary" : "bg-muted",
        )}
      >
        <span
          className={cn(
            "inline-block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform",
            value ? "translate-x-5.5" : "translate-x-1",
          )}
        />
      </button>
    </label>
  );
}

export function FormatFields({ config, onChange }: { config: Config; onChange: (next: Config) => void }) {
  const custom = !OVERS.includes(config.overs);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <SectionTitle>Overs a side</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {OVERS.map((n) => (
            <Chip
              key={n}
              label={String(n)}
              selected={config.overs === n}
              onClick={() => onChange({ ...config, overs: n })}
            />
          ))}
          <Chip
            label="Custom"
            selected={custom}
            onClick={() => onChange({ ...config, overs: custom ? config.overs : 8 })}
          />
        </div>
      </div>
      <div className="rounded-2xl bg-card px-4 py-1 ring-1 ring-border">
        {custom ? (
          <StepperRow
            label="Overs"
            value={config.overs}
            min={1}
            max={50}
            onChange={(overs) => onChange({ ...config, overs })}
          />
        ) : null}
        <StepperRow
          label="Players a side"
          value={config.playersPerTeam}
          min={2}
          max={15}
          onChange={(playersPerTeam) => onChange({ ...config, playersPerTeam })}
        />
      </div>
    </div>
  );
}

export function RulesEditor({ config, onChange }: { config: Config; onChange: (next: Config) => void }) {
  const set = <K extends keyof Config>(key: K, value: Config[K]) => onChange({ ...config, [key]: value });
  return (
    <div className="flex flex-col gap-6">
      <FormatFields config={config} onChange={onChange} />
      <div>
        <SectionTitle>Extras</SectionTitle>
        <div className="rounded-2xl bg-card px-4 py-1 ring-1 ring-border">
          <StepperRow label="Runs for a wide" value={config.wideRuns} min={0} max={5} onChange={(v) => set("wideRuns", v)} />
          <ToggleRow
            label="3 wides = 1 award"
            detail="Only every third wide scores the wide runs"
            value={config.wideEvery === 3}
            onChange={(v) => set("wideEvery", v ? 3 : 1)}
          />
          {config.wideEvery === 3 ? (
            <ToggleRow
              label="Restart wide count each over"
              value={config.wideCountPerOver}
              onChange={(v) => set("wideCountPerOver", v)}
            />
          ) : null}
          <StepperRow
            label="Runs for a no-ball"
            value={config.noBallRuns}
            min={0}
            max={5}
            onChange={(v) => set("noBallRuns", v)}
          />
          <ToggleRow label="Free hit after a no-ball" value={config.freeHit} onChange={(v) => set("freeHit", v)} />
          <ToggleRow label="Byes" value={config.byes} onChange={(v) => set("byes", v)} />
          <ToggleRow label="Leg-byes" value={config.legByes} onChange={(v) => set("legByes", v)} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Wides and no-balls never count as one of the six balls in an over.
        </p>
      </div>
      <div>
        <SectionTitle>Wickets</SectionTitle>
        <div className="rounded-2xl bg-card px-4 py-1 ring-1 ring-border">
          <ToggleRow
            label="LBW"
            detail="Turn off for games without an umpire"
            value={config.lbw}
            onChange={(v) => set("lbw", v)}
          />
          <ToggleRow
            label="Last man stands"
            detail="The final batter bats on alone"
            value={config.lastManStands}
            onChange={(v) => set("lastManStands", v)}
          />
        </div>
      </div>
      <div>
        <SectionTitle>Powerplay</SectionTitle>
        <div className="rounded-2xl bg-card px-4 py-1 ring-1 ring-border">
          <StepperRow
            label="Powerplay overs"
            value={Math.min(config.powerplayOvers, config.overs)}
            min={0}
            max={config.overs}
            onChange={(v) => set("powerplayOvers", v)}
            format={(v) => (v === 0 ? "Off" : String(v))}
          />
        </div>
      </div>
      <div>
        <SectionTitle>Bowling limits</SectionTitle>
        <BowlingLimitsFields config={config} maxPlayers={config.playersPerTeam} onChange={onChange} />
      </div>
    </div>
  );
}

function stripRole(p: Player): Player {
  const { role: _ignored, ...rest } = p;
  return rest;
}

function applyRole(players: Player[], targetId: string, role: PlayerRole | undefined): Player[] {
  return players.map((p) => {
    if (p.id === targetId) return role ? { ...stripRole(p), role } : stripRole(p);
    if (role && p.role === role) return stripRole(p);
    return p;
  });
}

export function TeamsEditor({
  teams,
  playersPerTeam,
  onChange,
}: {
  teams: Teams;
  playersPerTeam: number;
  onChange: (next: Teams) => void;
}) {
  const [side, setSide] = useState<TeamKey>("a");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<PlayerRole | undefined>(undefined);
  const team = teams[side];

  const addPlayer = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const isSub = playingXI(team).length >= playersPerTeam;
    const id = generateId();
    const player: Player = { id, name: trimmed, sub: isSub, ...(newRole ? { role: newRole } : {}) };
    const nextPlayers = newRole
      ? [...team.players.map((p) => (p.role === newRole ? stripRole(p) : p)), player]
      : [...team.players, player];
    onChange({
      ...teams,
      [side]: { ...team, players: nextPlayers },
    });
    setNewName("");
    setNewRole(undefined);
  };

  const toggleRole = (id: string, role: PlayerRole) => {
    const target = team.players.find((p) => p.id === id);
    const nextRole = target?.role === role ? undefined : role;
    onChange({
      ...teams,
      [side]: {
        ...team,
        players: applyRole(team.players, id, nextRole),
      },
    });
  };

  const quickFill = () => {
    const needed = Math.max(2, Math.min(playersPerTeam, 5)) - playingXI(team).length;
    if (needed <= 0) return;
    const prefix = side === "a" ? "Player A" : "Player B";
    const start = team.players.length + 1;
    const added: Player[] = Array.from({ length: needed }, (_, i) => ({
      id: generateId(),
      name: `${prefix}${start + i}`,
      sub: false,
    }));
    onChange({
      ...teams,
      [side]: { ...team, players: [...team.players, ...added] },
    });
  };

  const toggleSub = (id: string) => {
    onChange({
      ...teams,
      [side]: {
        ...team,
        players: team.players.map((p) => (p.id === id ? { ...p, sub: !p.sub } : p)),
      },
    });
  };

  const removePlayer = (id: string) => {
    onChange({
      ...teams,
      [side]: {
        ...team,
        players: team.players.filter((p) => p.id !== id),
      },
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2">
        {(["a", "b"] as const).map((k) => (
          <Chip
            key={k}
            label={`${teams[k].name} (${playingXI(teams[k]).length})`}
            selected={side === k}
            onClick={() => setSide(k)}
          />
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-border">
        <div className="flex flex-col gap-2">
          <label className="text-xs text-muted-foreground" htmlFor={`team-name-${side}`}>
            Team name
          </label>
          <input
            id={`team-name-${side}`}
            type="text"
            maxLength={40}
            value={team.name}
            onChange={(e) =>
              onChange({
                ...teams,
                [side]: { ...team, name: e.target.value },
              })
            }
            className="min-h-[42px] rounded-xl bg-input px-3 text-sm text-foreground outline-none ring-1 ring-border focus:ring-primary"
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted-foreground">Team colour</span>
          <div className="flex flex-wrap gap-2">
            {teamColors.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Select color ${hex}`}
                onClick={() =>
                  onChange({
                    ...teams,
                    [side]: { ...team, color: hex },
                  })
                }
                style={{ backgroundColor: hex }}
                className={cn(
                  "h-7 w-7 rounded-full transition-transform",
                  team.color === hex ? "scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-card" : "",
                )}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <SectionTitle className="mb-0">Squad</SectionTitle>
          {playingXI(team).length < Math.min(playersPerTeam, 5) ? (
            <button
              type="button"
              onClick={quickFill}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Auto-fill players
            </button>
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addPlayer();
          }}
          className="flex flex-col gap-2"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              maxLength={40}
              placeholder="Add player name"
              onChange={(e) => setNewName(e.target.value)}
              className="min-h-[44px] flex-1 rounded-xl bg-input px-3 text-sm text-foreground outline-none ring-1 ring-border focus:ring-primary"
            />
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
            >
              <UserPlus className="h-4 w-4" />
              Add
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Role (optional):</span>
            <button
              type="button"
              aria-pressed={newRole === "c"}
              onClick={() => setNewRole(newRole === "c" ? undefined : "c")}
              className={cn(
                "rounded-lg px-2.5 py-1 font-display text-xs font-bold tracking-wider transition-colors",
                newRole === "c" ? "bg-gold text-gold-foreground" : "bg-secondary text-foreground hover:bg-muted",
              )}
            >
              C · Captain
            </button>
            <button
              type="button"
              aria-pressed={newRole === "vc"}
              onClick={() => setNewRole(newRole === "vc" ? undefined : "vc")}
              className={cn(
                "rounded-lg px-2.5 py-1 font-display text-xs font-bold tracking-wider transition-colors",
                newRole === "vc"
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-foreground hover:bg-muted",
              )}
            >
              VC · Vice-Captain
            </button>
          </div>
        </form>

        <div className="rounded-2xl bg-card px-4 py-1 ring-1 ring-border">
          {team.players.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No players added yet.</p>
          ) : (
            team.players.map((p) => (
              <div
                key={p.id}
                className="flex min-h-[50px] items-center justify-between gap-2 border-b border-border py-2 last:border-b-0"
              >
                <span className="flex min-w-0 flex-1 items-center truncate text-sm text-foreground">
                  <span className="truncate">{p.name}</span>
                  <RoleBadge kind={p.role} />
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={p.role === "c"}
                    aria-label={`Set ${p.name} as Captain`}
                    onClick={() => toggleRole(p.id, "c")}
                    className={cn(
                      "rounded-md px-2 py-1 font-display text-xs font-bold tracking-wider transition-colors",
                      p.role === "c" ? "bg-gold text-gold-foreground" : "bg-secondary text-muted-foreground hover:text-foreground",
                    )}
                  >
                    C
                  </button>
                  <button
                    type="button"
                    aria-pressed={p.role === "vc"}
                    aria-label={`Set ${p.name} as Vice-Captain`}
                    onClick={() => toggleRole(p.id, "vc")}
                    className={cn(
                      "rounded-md px-2 py-1 font-display text-xs font-bold tracking-wider transition-colors",
                      p.role === "vc"
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-muted-foreground hover:text-foreground",
                    )}
                  >
                    VC
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSub(p.id)}
                    className={cn(
                      "rounded-lg px-2 py-1 text-xs font-semibold",
                      p.sub ? "bg-muted text-muted-foreground" : "bg-primary/15 text-primary",
                    )}
                  >
                    {p.sub ? "Sub" : "Playing"}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => removePlayer(p.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function CreateMatchForm({
  onCancel,
  onCreate,
}: {
  onCancel: () => void;
  onCreate: (input: { tournament: string; title: string; teams: Teams; config: Config }) => void;
}) {
  const [tournament, setTournament] = useState("");
  const [title, setTitle] = useState("");
  const [teamA, setTeamA] = useState("");
  const [teamB, setTeamB] = useState("");
  const [config, setConfig] = useState<Config>(defaultConfig);

  const a = teamA.trim() || "Team A";
  const b = teamB.trim() || "Team B";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onCreate({
          tournament: tournament.trim(),
          title: title.trim() || `${a} vs ${b}`,
          teams: {
            a: { name: a, color: teamColors[0], players: [] },
            b: { name: b, color: teamColors[1], players: [] },
          },
          config: { ...config, powerplayOvers: Math.min(config.powerplayOvers, config.overs) },
        });
      }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-3">
        <SectionTitle className="mb-0">Match</SectionTitle>
        <input
          type="text"
          value={tournament}
          onChange={(e) => setTournament(e.target.value)}
          maxLength={60}
          placeholder="Tournament name (optional)"
          className="min-h-[46px] rounded-xl bg-card px-4 text-sm text-foreground outline-none ring-1 ring-border focus:ring-primary"
        />
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={60}
          placeholder="Match title, e.g. Semi-final"
          className="min-h-[46px] rounded-xl bg-card px-4 text-sm text-foreground outline-none ring-1 ring-border focus:ring-primary"
        />
      </div>

      <div className="flex flex-col gap-3">
        <SectionTitle className="mb-0">Teams</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={teamA}
            onChange={(e) => setTeamA(e.target.value)}
            maxLength={40}
            placeholder="Team A name"
            className="min-h-[46px] rounded-xl bg-card px-4 text-sm text-foreground outline-none ring-1 ring-border focus:ring-primary"
          />
          <input
            type="text"
            value={teamB}
            onChange={(e) => setTeamB(e.target.value)}
            maxLength={40}
            placeholder="Team B name"
            className="min-h-[46px] rounded-xl bg-card px-4 text-sm text-foreground outline-none ring-1 ring-border focus:ring-primary"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          You add players and the full rules next, and can change them until the first ball.
        </p>
      </div>

      <FormatFields config={config} onChange={setConfig} />

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[48px] flex-1 rounded-xl bg-secondary px-4 text-sm font-semibold text-foreground hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="min-h-[48px] flex-1 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Create match room
        </button>
      </div>
    </form>
  );
}
