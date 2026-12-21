"use client";

import { useActionState } from "react";
import { CalendarDays, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { login } from "./actions";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, {
    message: "",
  });

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md">

        <Link
          href="/"
          className="mb-6 flex items-center gap-2 text-sm text-slate-600"
        >
          <ArrowLeft size={16} />
          Voltar ao início
        </Link>

        <section className="rounded-2xl bg-white border border-slate-200 p-8 shadow-sm">

          <div className="mb-8 flex items-center gap-3">
            <div className="rounded-xl bg-teal-700 p-3 text-white">
              <CalendarDays size={25} />
            </div>

            <span className="text-2xl font-bold text-slate-900">
              Agenda<span className="text-teal-700">Flow</span>
            </span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900">
            Acesse sua conta
          </h1>

          <p className="mt-2 mb-8 text-sm text-slate-500">
            Entre para gerenciar seus agendamentos.
          </p>

          <form action={formAction} className="space-y-5">

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                E-mail
              </label>

              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="seu@email.com"
                required
                className="w-full rounded-lg border border-slate-300 p-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Senha
              </label>

              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Digite sua senha"
                required
                className="w-full rounded-lg border border-slate-300 p-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {state.message && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {state.message}
              </div>
            )}

            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-lg bg-teal-700 p-3 font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
            >
              {pending ? "Entrando..." : "Entrar"}
            </button>

          </form>
        </section>

        <p className="mt-6 text-center text-xs text-slate-500">
          AgendaFlow — Plataforma de agendamentos
        </p>

      </div>
    </main>
  );
}