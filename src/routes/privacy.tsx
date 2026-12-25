import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({ component: Page });

function Page() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 24, lineHeight: 1.6 }}>
      <h1>CricPlay Privacy Policy</h1>
      <h2>Last updated</h2>
      <p>25 December 2026</p>
      <h2>What we collect</h2>
      <p>If you sign in with Google: your name, email address and profile picture. If you skip sign-in: a random guest account ID. We also store the matches, team names, player names and scores you enter, and the matches you follow. Our hosting providers may keep technical logs.</p>
      <h2>How we use it</h2>
      <p>To sign you in, save your matches and show live scores. We do not sell your data or show ads.</p>
      <h2>Who can see it</h2>
      <p>Anyone with a match room code can see that match, including team and player names.</p>
      <h2>Where it is stored</h2>
      <p>On Lovable Cloud and its database provider, Supabase. Google handles Google sign-in.</p>
      <h2>Deleting your data</h2>
      <p>Open Profile in the app and tap Delete account, or see the <a href="/delete-account">account deletion page</a>.</p>
      <h2>Contact</h2>
      <p>haricharan83729@gmail.com</p>
    </main>
  );
}
