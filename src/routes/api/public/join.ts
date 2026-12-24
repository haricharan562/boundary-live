import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/join")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "joinMatch",
        summary: "Follow a match by its room code. Followers can watch, never score.",
        input: z.object({ code: z.string().trim().min(4).max(12) }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.rpc("join_match", { p_code: input.code });
          if (error) throw error;
          if (!data) throw apiError(404, "No match has that code. Check it and try again.");
          return { id: data };
        },
      }),
    ),
  },
});
