import { router } from "expo-router";
import { useEffect } from "react";

import { useSession } from "./supabase-auth";

/** The signed-in user. Screens other than the first send a signed-out person back to it. */
export function useUser(options: { required?: boolean } = {}) {
  const { session, loading } = useSession();
  const userId = session?.user.id ?? null;
  const required = options.required ?? true;
  useEffect(() => {
    if (required && !loading && !userId) router.replace("/");
  }, [required, loading, userId]);
  const meta = (session?.user.user_metadata ?? {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" && value ? value : null);
  return {
    loading,
    userId,
    isGuest: !!session?.user.is_anonymous,
    email: session?.user.email ?? null,
    name: text(meta["full_name"]) ?? text(meta["name"]) ?? session?.user.email?.split("@")[0] ?? "",
    avatarUrl: text(meta["avatar_url"]) ?? text(meta["picture"]),
  };
}
