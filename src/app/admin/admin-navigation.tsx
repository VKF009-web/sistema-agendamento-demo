"use client";

import Link from "next/link";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import {
  LayoutDashboard,
  CalendarCheck,
  Clock,
  Bell,
  BarChart3,
  ExternalLink,
} from "lucide-react";

const menuItems = [
  {
    label: "Visão geral",
    href: "/admin",
    section: "visao-geral",
    icon: LayoutDashboard,
  },
  {
    label: "Atendimentos",
    href: "/admin#atendimentos",
    section: "atendimentos",
    icon: CalendarCheck,
  },
  {
    label: "Horários",
    href: "/admin#horarios",
    section: "horarios",
    icon: Clock,
  },
  {
    label: "Lembretes",
    href: "/admin/lembretes",
    section: null,
    icon: Bell,
  },
  {
    label: "Relatórios",
    href: "/admin/relatorios",
    section: null,
    icon: BarChart3,
  },
];

function subscribeToHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  window.addEventListener("popstate", callback);

  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener("popstate", callback);
  };
}

function getHash() {
  return window.location.hash.replace(/^#/, "");
}

function getServerHash() {
  return "";
}

export default function AdminNavigation() {
  const pathname = usePathname();

  const hash = useSyncExternalStore(
    subscribeToHash,
    getHash,
    getServerHash
  );

  const isDashboard = pathname === "/admin";

  const currentSection =
    hash === "atendimentos" || hash === "horarios"
      ? hash
      : "visao-geral";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 lg:p-4">
      <p className="mb-3 hidden px-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase lg:block">
        Menu administrativo
      </p>

      <nav
        aria-label="Menu administrativo"
        className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible"
      >
        {menuItems.map((item) => {
          const Icon = item.icon;

          const active = item.section
            ? isDashboard && currentSection === item.section
            : pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

          const className = [
            "flex shrink-0 items-center gap-3",
            "whitespace-nowrap rounded-xl",
            "px-4 py-3 text-sm font-medium",
            "no-underline transition-colors",
            "focus-visible:outline-2",
            "focus-visible:outline-teal-600",
            active
              ? "bg-teal-50 text-teal-800"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
          ].join(" ");

          const content = (
            <>
              <Icon
                size={19}
                strokeWidth={active ? 2.2 : 1.8}
                className="shrink-0"
                aria-hidden="true"
              />

              <span>{item.label}</span>
            </>
          );

          if (item.section) {
            const href = isDashboard
              ? `#${item.section}`
              : item.href;

            return (
              <a
                key={item.label}
                href={href}
                className={className}
                aria-current={active ? "location" : undefined}
              >
                {content}
              </a>
            );
          }

          return (
            <Link
              key={item.label}
              href={item.href}
              className={className}
              aria-current={active ? "page" : undefined}
            >
              {content}
            </Link>
          );
        })}

        <div className="hidden border-t border-slate-100 lg:my-2 lg:block" />

        <Link
          href="/"
          className="flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-4 py-3 text-sm font-medium text-slate-600 no-underline transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          <ExternalLink
            size={19}
            strokeWidth={1.8}
            aria-hidden="true"
          />

          <span>Página pública</span>
        </Link>
      </nav>
    </div>
  );
}