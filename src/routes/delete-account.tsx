import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/delete-account")({ component: Page });

function Page() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 24, lineHeight: 1.6 }}>
      <h1>Delete your CricPlay account</h1>
      <h2>In the app</h2>
      <p>Sign in, open Profile, tap Delete account and confirm.</p>
      <h2>Without the app</h2>
      <p>Email haricharan83729@gmail.com from the address you signed in with and ask us to delete your account.</p>
      <h2>What is deleted</h2>
      <p>Your account, profile, the matches you created and your list of followed matches.</p>
    </main>
  );
}
