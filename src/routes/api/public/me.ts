import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPatch } from "@/lib/api-route";

const Me = z.object({ id: z.uuid(), displayName: z.string(), avatarUrl: z.string().nullable() });

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        output: Me,
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase.from("profiles").select("id, display_name, avatar_url").eq("id", userId).maybeSingle();
          if (error) throw error;
          if (data) return { id: data.id, displayName: data.display_name, avatarUrl: data.avatar_url };
          // Accounts that predate the profile trigger get their row on first read.
          const created = await supabase.from("profiles").insert({ id: userId }).select("id, display_name, avatar_url").single();
          if (created.error) throw created.error;
          return { id: created.data.id, displayName: created.data.display_name, avatarUrl: created.data.avatar_url };
        },
      }),
      apiPatch({
        name: "updateMe",
        input: z.object({ displayName: z.string().trim().min(1).max(40) }),
        output: Me,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("profiles")
            .update({ display_name: input.displayName, updated_at: new Date().toISOString() })
            .eq("id", userId)
            .select("id, display_name, avatar_url")
            .single();
          if (error) throw error;
          return { id: data.id, displayName: data.display_name, avatarUrl: data.avatar_url };
        },
      }),
    ),
  },
});
