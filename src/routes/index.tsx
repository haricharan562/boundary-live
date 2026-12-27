import { createFileRoute } from "@tanstack/react-router";
import { Lock, LogIn, Moon, Plus, QrCode, Search, Sun, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AppErrorBoundary } from "@/components/cricket/AppErrorBoundary";
import { JoinMatchDialog } from "@/components/cricket/JoinMatchDialog";
import { MatchCard } from "@/components/cricket/MatchCard";
import { MatchRoom } from "@/components/cricket/MatchRoom";
import { CreateMatchForm } from "@/components/cricket/MatchSetup";
import { ProfileScreen, UserAvatar } from "@/components/cricket/ProfileScreen";
import { SignInScreen } from "@/components/cricket/SignInScreen";
import { SplashIntro } from "@/components/cricket/SplashIntro";
import { Chip, OverStrip, SectionTitle, Wordmark } from "@/components/cricket/parts";
import {
  ensureUserProfile,
  signInWithGoogle,
  toAccountUser,
  updateUserDisplayName,
  type AccountUser,
  type UserProfileDoc,
} from "@/lib/cricket/account";
import {
  createCloudMatch,
  deleteCloudMatch,
  joinCloudMatch,
  mergeCloudMatches,
  subscribeCloudMatches,
  updateCloudMatch,
} from "@/lib/cricket/cloud";
import {
  buildMatch,
  loadMatches,
  loadTheme,
  saveTheme,
  subscribeMatches,
  type LocalMatch,
} from "@/lib/cricket/store";
import type { Config, Teams } from "@/lib/cricket/types";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CricPlay — Live Cricket Scoring" },
      { name: "description", content: "Score a local cricket match ball by ball and share a room code so everyone follows live." },
      { property: "og:title", content: "CricPlay — Live Cricket Scoring" },
      { property: "og:description", content: "Score a local cricket match ball by ball and share a room code so everyone follows live." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Filter = "all" | "live" | "upcoming" | "completed";
type Screen = "home" | "create" | "match" | "profile";

const GUEST_KEY = "cricplay.guest.v1";

function readGuestFlag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(GUEST_KEY) === "1";
  } catch {
    return false;
  }
}

function writeGuestFlag(value: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (value) window.sessionStorage.setItem(GUEST_KEY, "1");
    else window.sessionStorage.removeItem(GUEST_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function Index() {
  const [authReady, setAuthReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [guestMode, setGuestMode] = useState(false);

  const [matches, setMatches] = useState<LocalMatch[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [screen, setScreen] = useState<Screen>("home");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [initialRoomView, setInitialRoomView] = useState<"room" | "score">("room");
  const [filter, setFilter] = useState<Filter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  // Load saved theme and guest flag on mount, then follow the signed-in account.
  useEffect(() => {
    const savedTheme = loadTheme();
    setTheme(savedTheme);
    document.documentElement.classList.toggle("dark", savedTheme === "dark");
    setGuestMode(readGuestFlag());

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Token refreshes keep the same person signed in; only identity changes matter here.
      if (event === "TOKEN_REFRESHED") return;
      const next = session?.user ? toAccountUser(session.user) : null;
      setUser((prev) => (prev?.uid === next?.uid ? prev : next));
      if (next) {
        setGuestMode(false);
        writeGuestFlag(false);
      }
      setAuthReady(true);
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  // The saved profile holds the display name the user chose.
  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    ensureUserProfile(user)
      .then((saved) => {
        if (!cancelled) setProfile(saved);
      })
      .catch(() => {
        if (cancelled) return;
        setProfile({
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          ...(user.photoUrl ? { photoUrl: user.photoUrl } : {}),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Sync matches from the account when signed in, or from localStorage when in guest mode.
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady) return;
    if (uid) {
      setHydrated(false);
      setMatches([]);
      return subscribeCloudMatches(
        uid,
        (cloudMatches) => {
          setMatches((prev) => mergeCloudMatches(prev, cloudMatches));
          setHydrated(true);
        },
        () => {
          setHydrated(true);
          showNotice("Couldn't sync matches from your account");
        },
      );
    }
    if (guestMode) {
      setMatches(loadMatches());
      setHydrated(true);
      return subscribeMatches(() => {
        setMatches(loadMatches());
      });
    }
    setMatches([]);
    setHydrated(true);
    return undefined;
  }, [authReady, uid, guestMode, showNotice]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    saveTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  const handleIntroDone = useCallback(() => {
    setIntroDone(true);
  }, []);

  const handleGuestSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch {
      showNotice("Google sign-in didn't go through. Please try again.");
    }
  };

  const handleCreate = (input: { tournament: string; title: string; teams: Teams; config: Config }) => {
    if (!user) {
      showNotice("Please sign in with Google to create a match room");
      return;
    }
    const existingCodes = new Set(matches.map((m) => m.code));
    const created = buildMatch({ ...input, existingCodes });
    setMatches((prev) => [created, ...prev]);
    void createCloudMatch(user.uid, created).catch(() => {
      showNotice("Couldn't save match to cloud");
    });
    setInitialRoomView("room");
    setActiveId(created.id);
    setScreen("match");
    showNotice(`Match room ${created.code} created`);
  };

  const handleRematch = (input: { tournament: string; title: string; teams: Teams; config: Config }) => {
    if (!user) {
      showNotice("Please sign in with Google to start a rematch");
      return;
    }
    const existingCodes = new Set(matches.map((m) => m.code));
    const created = buildMatch({ ...input, existingCodes });
    setMatches((prev) => [created, ...prev]);
    void createCloudMatch(user.uid, created).catch(() => {
      showNotice("Couldn't save rematch to cloud");
    });
    setInitialRoomView("score");
    setActiveId(created.id);
    setScreen("match");
    showNotice(`Rematch created · Room ${created.code}`);
  };

  const handleUpdate = (updated: LocalMatch) => {
    if (!user) {
      showNotice("Sign in with Google to update or score a match");
      return;
    }
    setMatches((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    updateCloudMatch(updated).catch((error: unknown) => {
      const elsewhere = error instanceof Error && error.message.includes("changed elsewhere");
      showNotice(elsewhere ? "The score changed on another device. Showing the latest." : "Couldn't save the latest update. Check your connection.");
    });
  };

  const handleDelete = (id: string) => {
    if (!user) {
      showNotice("Sign in with Google to delete a match");
      return;
    }
    setMatches((prev) => prev.filter((m) => m.id !== id));
    void deleteCloudMatch(id).catch(() => {
      showNotice("Couldn't delete match from cloud");
    });
    setActiveId(null);
    setScreen("home");
    showNotice("Match deleted");
  };

  const openJoined = (id: string) => {
    setJoinError(null);
    setJoinCode("");
    setJoinOpen(false);
    setInitialRoomView("room");
    setActiveId(id);
    setScreen("match");
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.replace(/\s+/g, "").toUpperCase();
    if (!cleaned) {
      setJoinError("Enter the room code the scorer shared.");
      return;
    }
    const found = matches.find((m) => m.code.toUpperCase() === cleaned);
    if (found) {
      openJoined(found.id);
      return;
    }
    if (!user) {
      setJoinError("Sign in with Google to follow a match with its room code.");
      return;
    }
    joinCloudMatch(user.uid, cleaned)
      .then((joined) => {
        if (!joined) {
          setJoinError("No match has that code. Check it and try again.");
          return;
        }
        setMatches((prev) => (prev.some((m) => m.id === joined.id) ? prev : [joined, ...prev]));
        openJoined(joined.id);
      })
      .catch(() => {
        setJoinError("Couldn't look up that code. Check your connection and try again.");
      });
  };

  const activeMatch = useMemo(() => matches.find((m) => m.id === activeId) ?? null, [matches, activeId]);

  const counts = useMemo(
    () => ({
      all: matches.length,
      live: matches.filter((m) => m.status === "live").length,
      upcoming: matches.filter((m) => m.status === "upcoming").length,
      completed: matches.filter((m) => m.status === "completed").length,
    }),
    [matches],
  );

  const filtered = useMemo(() => {
    const byStatus = filter === "all" ? matches : matches.filter((m) => m.status === filter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.tournament.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.teams.a.name.toLowerCase().includes(q) ||
        m.teams.b.name.toLowerCase().includes(q),
    );
  }, [matches, filter, searchQuery]);

  const liveMatches = useMemo(() => filtered.filter((m) => m.status === "live"), [filtered]);
  const upcomingMatches = useMemo(() => filtered.filter((m) => m.status === "upcoming"), [filtered]);
  const completedMatches = useMemo(() => filtered.filter((m) => m.status === "completed"), [filtered]);

  const displayName = profile?.displayName ?? user?.displayName ?? (guestMode ? "Guest" : "");
  const firstName = displayName ? displayName.split(" ")[0] : "";

  if (!introDone || !authReady) {
    return (
      <AppErrorBoundary>
        <main className="min-h-screen bg-background text-foreground">
          <SplashIntro ready={authReady} onDone={handleIntroDone} />
        </main>
      </AppErrorBoundary>
    );
  }

  if (!user && !guestMode) {
    return (
      <AppErrorBoundary>
        <main className="min-h-screen bg-background text-foreground">
          <SignInScreen
            theme={theme}
            onToggleTheme={toggleTheme}
            onSkip={() => {
              writeGuestFlag(true);
              setGuestMode(true);
              setScreen("home");
            }}
          />
        </main>
      </AppErrorBoundary>
    );
  }

  return (
    <AppErrorBoundary>
      <main className="min-h-screen bg-background text-foreground">
      {screen === "profile" ? (
        <ProfileScreen
          profile={profile}
          isGuest={!user}
          matches={matches}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSaveName={async (nextName) => {
            if (!user) return;
            const saved = await updateUserDisplayName(user, nextName);
            setProfile((prev) => (prev ? { ...prev, displayName: saved } : prev));
          }}
          onSignedOut={() => {
            writeGuestFlag(false);
            setGuestMode(false);
            setScreen("home");
            setActiveId(null);
          }}
          onBack={() => setScreen("home")}
          onNotify={showNotice}
        />
      ) : screen === "match" && activeMatch ? (
        <MatchRoom
          key={activeMatch.id}
          match={user ? activeMatch : { ...activeMatch, isOwner: false }}
          initialView={initialRoomView}
          onBack={() => {
            setInitialRoomView("room");
            setScreen("home");
            setActiveId(null);
          }}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onRematch={handleRematch}
          onNotify={showNotice}
        />
      ) : screen === "create" ? (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 pb-16">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-bold text-foreground">New match</h1>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setScreen("home")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          {user ? (
            <CreateMatchForm onCancel={() => setScreen("home")} onCreate={handleCreate} />
          ) : (
            <div className="flex flex-col items-center gap-4 rounded-2xl bg-card p-6 text-center ring-1 ring-border">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                <Lock className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-bold text-foreground">Sign in required</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Guest users can follow matches with a room code, but need to sign in with Google to create or score a room.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGuestSignIn}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <LogIn className="h-4 w-4" />
                Sign in with Google
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 pb-28">
          <header className="flex items-center justify-between">
            <Wordmark size="sm" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
              >
                {theme === "dark" ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
              </button>
              <button
                type="button"
                onClick={() => setScreen("profile")}
                aria-label="Profile and settings"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-opacity hover:opacity-85"
              >
                <UserAvatar name={displayName || "G"} photoUrl={profile?.photoUrl} size={38} />
              </button>
            </div>
          </header>

          <div>
            <p className="text-xs text-muted-foreground">
              {firstName ? `Hi ${firstName}` : "Score the match. Share the code. Everyone follows live."}
            </p>
            <h1 className="mt-0.5 font-display text-3xl font-bold leading-tight text-foreground">Matches</h1>
          </div>

          {!user ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-3.5 py-3 ring-1 ring-border">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                  <Lock className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">Guest mode · View only</p>
                  <p className="text-[11px] text-muted-foreground">
                    Room creation and scoring require signing in with Google.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleGuestSignIn}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </button>
            </div>
          ) : null}

          {matches.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {matches.length > 2 ? (
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search team, title, or room code…"
                    aria-label="Search matches"
                    className="min-h-[38px] w-full rounded-xl bg-card pr-3 pl-9 text-xs text-foreground outline-none ring-1 ring-border placeholder:text-muted-foreground focus:ring-primary"
                  />
                </div>
              ) : null}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: `All (${counts.all})` },
                    { id: "live", label: `Live (${counts.live})` },
                    { id: "upcoming", label: `Upcoming (${counts.upcoming})` },
                    { id: "completed", label: `History (${counts.completed})` },
                  ] as const
                ).map((item) => (
                  <Chip
                    key={item.id}
                    label={item.label}
                    selected={filter === item.id}
                    onClick={() => setFilter(item.id)}
                    className="min-h-[30px] px-2.5 text-[11px]"
                  />
                ))}
              </div>
            </div>
          ) : null}

          {!hydrated ? (
            <div className="flex flex-col gap-3">
              <div className="h-36 rounded-2xl bg-card ring-1 ring-border" />
              <div className="h-36 rounded-2xl bg-card ring-1 ring-border" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-start gap-4 rounded-2xl bg-card p-6 ring-1 ring-border">
              <OverStrip labels={["•", "1", "4", "W", "6"]} />
              <div>
                <h2 className="font-display text-2xl font-semibold text-foreground">
                  {matches.length === 0 ? "No matches yet" : "No matching fixtures"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {matches.length === 0
                    ? "Create a match room to start scoring, or enter a room code to open a match."
                    : "Try switching the filter to see your other matches."}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {liveMatches.length > 0 ? (
                <section>
                  <SectionTitle>Live now</SectionTitle>
                  <div className="flex flex-col gap-3">
                    {liveMatches.map((m) => (
                      <MatchCard
                        key={m.id}
                        match={m}
                        onOpen={(id) => {
                          setInitialRoomView("room");
                          setActiveId(id);
                          setScreen("match");
                        }}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {upcomingMatches.length > 0 ? (
                <section>
                  <SectionTitle>Upcoming</SectionTitle>
                  <div className="flex flex-col gap-3">
                    {upcomingMatches.map((m) => (
                      <MatchCard
                        key={m.id}
                        match={m}
                        onOpen={(id) => {
                          setInitialRoomView("room");
                          setActiveId(id);
                          setScreen("match");
                        }}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {completedMatches.length > 0 ? (
                <section>
                  <SectionTitle>Match history</SectionTitle>
                  <div className="flex flex-col gap-3">
                    {completedMatches.map((m) => (
                      <MatchCard
                        key={m.id}
                        match={m}
                        onOpen={(id) => {
                          setInitialRoomView("room");
                          setActiveId(id);
                          setScreen("match");
                        }}
                      />
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          )}

          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
            <div className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setJoinError(null);
                  setJoinOpen(true);
                }}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-secondary px-4 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <QrCode className="h-3.5 w-3.5" />
                Join with code
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={() => setScreen("create")}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New match
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  title="Sign in with Google to create a match room"
                  className="flex min-h-[44px] cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-secondary px-4 text-xs font-semibold text-muted-foreground opacity-60 ring-1 ring-border"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Create locked
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <JoinMatchDialog
        open={joinOpen}
        code={joinCode}
        error={joinError}
        onChangeCode={(next) => {
          setJoinCode(next);
          setJoinError(null);
        }}
        onClose={() => setJoinOpen(false)}
        onSubmit={handleJoin}
      />

      {notice ? (
        <div
          role="status"
          className="fixed bottom-18 left-1/2 z-50 -translate-x-1/2 rounded-full bg-card px-3.5 py-1.5 text-[11px] font-semibold text-foreground ring-1 ring-border shadow-lg"
        >
          {notice}
        </div>
      ) : null}
      </main>
    </AppErrorBoundary>
  );
}
