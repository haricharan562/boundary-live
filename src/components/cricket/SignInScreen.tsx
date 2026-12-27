import { Loader2, Moon, Sun } from "lucide-react";
import { useState } from "react";

import { signInWithGoogle } from "@/lib/cricket/account";

import { OverStrip, Wordmark } from "./parts";

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.21 7.21 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

export function SignInScreen({
  theme,
  onToggleTheme,
  onSkip,
}: {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onSkip: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      // Closing the Google window is a choice, not a failure: it shows no message.
      await signInWithGoogle();
    } catch (err) {
      const message = err instanceof Error ? err.message.toLowerCase() : "";
      if (message.includes("popup") && message.includes("block")) {
        setError("Your browser blocked the Google window. Allow pop-ups for this site and try again.");
      } else if (message.includes("network") || message.includes("fetch")) {
        setError("Couldn't reach Google. Check your connection and try again.");
      } else {
        setError("Google sign-in didn't go through. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-between px-5 py-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
        >
          {theme === "dark" ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
        </button>
      </div>

      <div className="my-auto flex flex-col gap-5 py-8">
        <Wordmark size="lg" />
        <h1 className="max-w-md font-display text-3xl font-bold leading-tight text-foreground sm:text-4xl">
          Score the match. Share the code. Everyone follows live.
        </h1>
        <div className="flex flex-col gap-2.5">
          <OverStrip labels={["1", "•", "4", "W", "6"]} size={28} />
          <p className="text-xs text-muted-foreground">
            For street games, college tournaments, and club fixtures.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 pb-4">
        {error ? (
          <p className="rounded-xl bg-destructive/15 px-3.5 py-2 text-center text-xs font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 text-xs font-semibold text-zinc-900 shadow-sm ring-1 ring-black/10 transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin text-zinc-700" /> : <GoogleIcon />}
          <span>{busy ? "Signing in…" : "Continue with Google"}</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={onSkip}
          className="min-h-[42px] w-full rounded-xl bg-secondary px-4 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
        >
          Skip for now (guest mode)
        </button>

        <p className="text-center text-[11px] text-muted-foreground">
          Sign in to save matches to your account and keep them synced across devices.
        </p>
      </div>
    </div>
  );
}
