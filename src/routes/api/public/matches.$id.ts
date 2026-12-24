import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPatch, apiPut } from "@/lib/api-route";
import { Config, DETAIL_COLUMNS, emptySummary, MatchDetail, MatchEventInput, Summary, Teams, toDetail } from "@/lib/api-schemas/match";

export const Route = createFileRoute("/api/public/matches/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMatch",
        input: z.object({ id: z.uuid() }),
        output: MatchDetail,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase.from("matches").select(DETAIL_COLUMNS).eq("id", input.id).maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Match not found");
          return toDetail(data, userId);
        },
      }),
      apiPatch({
        name: "updateMatchSetup",
        summary: "The owner edits names, teams and rules before the first ball.",
        input: z.object({
          id: z.uuid(),
          tournament: z.string().trim().max(60).optional(),
          title: z.string().trim().min(1).max(60).optional(),
          teams: Teams.optional(),
          config: Config.optional(),
        }),
        output: MatchDetail,
        handler: async ({ input, supabase, userId }) => {
          const current = await supabase.from("matches").select(DETAIL_COLUMNS).eq("id", input.id).eq("owner_id", userId).maybeSingle();
          if (current.error) throw current.error;
          if (!current.data) throw apiError(404, "Match not found");
          if (current.data.status !== "upcoming") throw apiError(409, "Teams and rules are locked once the match has started.");
          const before = toDetail(current.data, userId);
          const teams = input.teams ?? before.teams;
          const config = input.config ?? before.config;
          const { data, error } = await supabase
            .from("matches")
            .update({
              tournament: input.tournament ?? before.tournament,
              title: input.title ?? before.title,
              teams,
              config,
              summary: emptySummary(teams, config),
              updated_at: new Date().toISOString(),
            })
            .eq("id", input.id)
            .eq("owner_id", userId)
            .eq("status", "upcoming")
            .select(DETAIL_COLUMNS)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(409, "Teams and rules are locked once the match has started.");
          return toDetail(data, userId);
        },
      }),
      apiPut({
        name: "saveScore",
        summary: "The owner saves the ball-by-ball record. Refused when another save got there first.",
        input: z.object({
          id: z.uuid(),
          baseVersion: z.number().int().min(0),
          events: z.array(MatchEventInput).max(2000),
          summary: Summary,
          status: z.enum(["upcoming", "live", "completed"]),
        }),
        output: z.object({ version: z.number().int() }),
        handler: async ({ input, supabase, userId }) => {
          // One conditional update: it only lands on the version the phone last saw, so a repeated or
          // out-of-order save can never double-count a ball.
          const { data, error } = await supabase
            .from("matches")
            .update({
              events: input.events,
              summary: input.summary,
              status: input.status,
              version: input.baseVersion + 1,
              updated_at: new Date().toISOString(),
            })
            .eq("id", input.id)
            .eq("owner_id", userId)
            .eq("version", input.baseVersion)
            .select("version")
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(409, "The score changed elsewhere. Reloading the latest.");
          return { version: data.version };
        },
      }),
      apiDelete({
        name: "removeMatch",
        summary: "The owner deletes the match; a follower stops following it.",
        input: z.object({ id: z.uuid() }),
        output: z.object({ removed: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const owned = await supabase.from("matches").delete().eq("id", input.id).eq("owner_id", userId).select("id");
          if (owned.error) throw owned.error;
          if (owned.data.length > 0) return { removed: true };
          const followed = await supabase.from("match_followers").delete().eq("match_id", input.id).eq("user_id", userId).select("match_id");
          if (followed.error) throw followed.error;
          return { removed: followed.data.length > 0 };
        },
      }),
    ),
  },
});
