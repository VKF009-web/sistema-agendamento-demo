import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";

export type UserRole = "admin" | "client";

export type UserProfile = {
  display_name: string | null;
  role: UserRole;
  active: boolean;
};

export async function requireActiveProfile() {
  await connection();

  const supabase = await createServerSupabase();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("display_name, role, active")
      .eq("id", user.id)
      .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.active !== true ||
    !["admin", "client"].includes(profile.role)
  ) {
    redirect("/acesso-negado");
  }

  return {
    supabase,
    user,
    profile: profile as UserProfile,
  };
}

export async function requireAdmin() {
  const session = await requireActiveProfile();

  if (session.profile.role !== "admin") {
    redirect("/conta");
  }

  return session;
}

export async function requireClient() {
  const session = await requireActiveProfile();

  if (session.profile.role !== "client") {
    redirect("/admin");
  }

  return session;
}