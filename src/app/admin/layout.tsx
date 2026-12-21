import Link from "next/link";

import { Suspense, type ReactNode } from "react";

import {
  CalendarDays,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { requireAdmin } from "@/lib/auth/access";
import { logout } from "@/app/login/actions";

import AdminNavigation from "./admin-navigation";

type AdminLayoutProps = {
  children: ReactNode;
};

async function AdminShell({
  children,
}: AdminLayoutProps) {
  await requireAdmin();

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <Link
            href="/admin"
            className="flex items-center gap-3 no-underline"
          >
            <div className="rounded-xl bg-teal-700 p-3 text-white">
              <CalendarDays
                size={24}
                aria-hidden="true"
              />
            </div>

            <div>
              <div className="text-xl font-bold tracking-tight text-slate-900">
                Agenda<span className="text-teal-700">Flow</span>
              </div>

              <p className="m-0 mt-1 text-xs text-slate-500">
                Administração
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 text-sm font-medium text-teal-700 sm:flex">
              <ShieldCheck
                size={18}
                aria-hidden="true"
              />

              <span>Administrador</span>
            </div>

            <form action={logout}>
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100"
              >
                <LogOut
                  size={17}
                  aria-hidden="true"
                />

                Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-6 px-5 py-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-6">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                Carregando menu...
              </div>
            }
          >
            <AdminNavigation />
          </Suspense>
        </aside>

        <div className="min-w-0">
          {children}
        </div>
      </div>

      <footer className="mx-auto max-w-7xl px-5 py-6 text-center text-xs text-slate-500">
        AgendaFlow — Administração
      </footer>
    </div>
  );
}

export default function AdminLayout({
  children,
}: AdminLayoutProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100">
          <p className="text-sm font-medium text-slate-500">
            Carregando administração...
          </p>
        </div>
      }
    >
      <AdminShell>
        {children}
      </AdminShell>
    </Suspense>
  );
}