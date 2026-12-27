import { ArrowLeft, LogIn, LogOut, Moon, Sun } from "lucide-react";
import { useState } from "react";

import { signInWithGoogle, signOutUser, type UserProfileDoc } from "@/lib/cricket/account";
import { initials } from "@/lib/cricket/types";
import type { LocalMatch } from "@/lib/cricket/store";

import { SectionTitle } from "./parts";

export function UserAvatar({
  name,
  photoUrl,
  size = 38,
}: {
  name: string;
  photoUrl?: string | undefined;
  size?: number;
}) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className="shrink-0 rounded-full object-cover ring-1 ring-border"
      />
    );
  }
  return (
    <span
      style={{
        width: size,
        height: size,
        fontSize: Math.max(12, Math.round(size * 0.38)),
      }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-primary/20 font-display font-bold text-primary ring-1 ring-primary/40"
      aria-hidden="true"
    >
      {initials(name || "G")}
    </span>
  );
}

export function ProfileScreen({
  profile,
  isGuest,
  matches,
  theme,
  onToggleTheme,
  onSaveName,
  onSignedOut,
  onBack,
  onNotify,
}: {
  profile: UserProfileDoc | null;
  isGuest: boolean;
  matches: LocalMatch[];
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onSaveName: (nextName: string) => Promise<void>;
  onSignedOut: () => void;
  onBack: () => void;
  onNotify: (msg: string) => void;
}) {
  const displayName = profile?.displayName ?? (isGuest ? "Guest" : "Scorer");
  const [draftName, setDraftName] = useState(displayName);
  const [busy, setBusy] = useState(false);

  const liveCount = matches.filter((m) => m.status === "live").length;
  const doneCount = matches.filter((m) => m.status === "completed").length;
  const dirty = !isGuest && Boolean(profile) && draftName.trim().length > 0 && draftName.trim() !== displayName;

  const handleSave = async () => {
    setBusy(true);
    try {
      await onSaveName(draftName.trim());
      onNotify("Display name saved");
    } catch {
      onNotify("Couldn't save your display name");
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = async () => {
    setBusy(true);
    try {
      const outcome = await signInWithGoogle();
      if (outcome === "signed-in") onBack();
    } catch {
      onNotify("Sign-in didn't go through. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      if (!isGuest) {
        await signOutUser();
      }
      onSignedOut();
    } catch {
      onNotify("Couldn't sign out. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-5 pb-16">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to matches"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="font-display text-2xl font-bold text-foreground">Profile</h1>
      </div>

      <div className="flex items-center gap-3.5 rounded-2xl bg-card p-4 ring-1 ring-border">
        <UserAvatar name={displayName} photoUrl={profile?.photoUrl} size={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xl font-bold leading-tight text-foreground">
            {displayName}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {isGuest ? "Guest session (saved on this device)" : profile?.email || "Signed in"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 rounded-2xl bg-card p-3.5 ring-1 ring-border">
        <div>
          <p className="font-display text-2xl font-bold tabular-nums text-foreground">{matches.length}</p>
          <p className="text-[11px] text-muted-foreground">Matches</p>
        </div>
        <div>
          <p className="font-display text-2xl font-bold tabular-nums text-live">{liveCount}</p>
          <p className="text-[11px] text-muted-foreground">Live</p>
        </div>
        <div>
          <p className="font-display text-2xl font-bold tabular-nums text-gold">{doneCount}</p>
          <p className="text-[11px] text-muted-foreground">Completed</p>
        </div>
      </div>

      {!isGuest && profile ? (
        <div className="flex flex-col gap-2">
          <SectionTitle className="mb-0">Display name</SectionTitle>
          <input
            type="text"
            value={draftName}
            maxLength={60}
            onChange={(e) => setDraftName(e.target.value)}
            aria-label="Display name"
            className="min-h-[46px] rounded-xl bg-input px-3.5 text-sm text-foreground outline-none ring-1 ring-border focus:ring-primary"
          />
          {dirty ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleSave}
              className="min-h-[44px] rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save name"}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <SectionTitle className="mb-0">Appearance</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              if (theme !== "dark") onToggleTheme();
            }}
            aria-pressed={theme === "dark"}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
              theme === "dark"
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-foreground hover:bg-muted"
            }`}
          >
            <Moon className="h-4 w-4" />
            Dark
          </button>
          <button
            type="button"
            onClick={() => {
              if (theme !== "light") onToggleTheme();
            }}
            aria-pressed={theme === "light"}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
              theme === "light"
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-foreground hover:bg-muted"
            }`}
          >
            <Sun className="h-4 w-4" />
            Light
          </button>
        </div>
      </div>

      {isGuest ? (
        <button
          type="button"
          disabled={busy}
          onClick={handleSignIn}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <LogIn className="h-4 w-4" />
          Sign in with Google
        </button>
      ) : null}

      <button
        type="button"
        disabled={busy}
        onClick={handleSignOut}
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-secondary px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50"
      >
        <LogOut className="h-4 w-4" />
        {isGuest ? "Exit guest mode" : "Sign out"}
      </button>
    </div>
  );
}
