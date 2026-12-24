import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { CARD_COLUMNS, Config, DETAIL_COLUMNS, emptySummary, MatchCard, MatchDetail, Teams, toCard, toDetail } from "@/lib/api-schemas/match";

// No 0/O or 1/I/L, so a code read aloud at the ground is typed right.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function roomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const Route = createFileRoute("/api/public/matches")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMatches",
        summary: "Matches the caller created or joined with a room code, newest first.",
        output: z.object({ matches: z.array(MatchCard) }),
        handler: async ({ supabase, userId }) => {
          // Row-level security limits this to the caller's own and joined matches.
          const { data, error } = await supabase
            .from("matches")
            .select(CARD_COLUMNS)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(200);
          if (error) throw error;
          return { matches: data.map((row) => toCard(row, userId)) };
        },
      }),
      apiPost({
        name: "createMatch",
        input: z.object({
          tournament: z.string().trim().max(60),
          title: z.string().trim().min(1).max(60),
          teams: Teams,
          config: Config,
        }),
        output: MatchDetail,
        handler: async ({ input, supabase, userId }) => {
          for (let attempt = 0; attempt < 5; attempt += 1) {
            const { data, error } = await supabase
              .from("matches")
              .insert({
                owner_id: userId,
                code: roomCode(),
                tournament: input.tournament,
                title: input.title,
                teams: input.teams,
                config: input.config,
                summary: emptySummary(input.teams, input.config),
              })
              .select(DETAIL_COLUMNS)
              .single();
            if (!error) return toDetail(data, userId);
            // 23505: the room code is taken; draw another.
            if (error.code !== "23505") throw error;
          }
          throw apiError(503, "Could not create a room code. Try again.");
        },
      }),
    ),
  },
});
