// Sign-in and the user's profile, on the app's own backend.

import type { User } from "@supabase/supabase-js";

import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

export type AccountUser = { uid: string; email: string; displayName: string; photoUrl: string };

export type UserProfileDoc = {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cleanDisplayName(raw: string, email: string): string {
  const fallback = email ? (email.split("@")[0] ?? "Scorer") : "Scorer";
  return ((raw || fallback).trim() || "Scorer").slice(0, 40);
}

export function toAccountUser(user: User): AccountUser {
  const meta = user.user_metadata;
  const email = (user.email ?? "").trim();
  return {
    uid: user.id,
    email,
    displayName: cleanDisplayName(text(meta["full_name"]) || text(meta["name"]), email),
    photoUrl: text(meta["avatar_url"]) || text(meta["picture"]),
  };
}

/** Resolves to "cancelled" when the person closed the Google window; that is not an error. */
export async function signInWithGoogle(): Promise<"signed-in" | "redirected" | "cancelled"> {
  const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
  if (result.redirected) return "redirected";
  if (result.error) {
    if (/cancel|closed|denied|dismiss/i.test(result.error.message)) return "cancelled";
    throw result.error;
  }
  return "signed-in";
}

export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}

function toProfile(user: AccountUser, displayName: string, avatarUrl: string | null): UserProfileDoc {
  const photoUrl = (avatarUrl ?? "").trim() || user.photoUrl;
  return {
    uid: user.uid,
    displayName: displayName.trim() || user.displayName,
    email: user.email,
    ...(photoUrl ? { photoUrl } : {}),
  };
}

export async function ensureUserProfile(user: AccountUser): Promise<UserProfileDoc> {
  const found = await supabase.from("profiles").select("display_name, avatar_url").eq("id", user.uid).maybeSingle();
  if (found.error) throw new Error(found.error.message);
  if (found.data) return toProfile(user, found.data.display_name, found.data.avatar_url);
  // Accounts that predate the sign-up trigger get their row on first read.
  const created = await supabase
    .from("profiles")
    .insert({ id: user.uid, display_name: user.displayName, avatar_url: user.photoUrl || null })
    .select("display_name, avatar_url")
    .single();
  if (created.error) throw new Error(created.error.message);
  return toProfile(user, created.data.display_name, created.data.avatar_url);
}

export async function updateUserDisplayName(user: AccountUser, nextName: string): Promise<string> {
  const cleaned = cleanDisplayName(nextName, user.email);
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: cleaned, updated_at: new Date().toISOString() })
    .eq("id", user.uid);
  if (error) throw new Error(error.message);
  return cleaned;
}
