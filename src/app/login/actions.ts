"use server";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";

type LoginState = {
  message: string;
};

export async function login(
  _previousState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return {
      message: "Preencha o e-mail e a senha.",
    };
  }

  const supabase = await createServerSupabase();

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return {
      message: "Não foi possível entrar. Verifique suas credenciais.",
    };
  }

  redirect("/conta");
}

export async function logout() {
  const supabase = await createServerSupabase();

  const { error } = await supabase.auth.signOut({
    scope: "local",
  });

  if (error) {
    throw new Error("Não foi possível encerrar a sessão.");
  }

  redirect("/login");
}