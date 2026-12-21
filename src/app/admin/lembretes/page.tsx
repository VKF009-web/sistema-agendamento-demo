import { Suspense } from "react";
import Link from "next/link";
import { Bell, Clock, LoaderCircle, MailCheck, CircleAlert, Ban, ExternalLink } from "lucide-react";

import { requireAdmin } from "@/lib/auth/access";


type Reminder = {
  reminder_id: string;
  appointment_id: string;
  client_name: string | null;
  service_name: string;
  appointment_status: string;
  starts_at: string;
  scheduled_for: string;
  status: string;
  attempt_count: number;
  next_attempt_at: string | null;
  claimed_at: string | null;
  processed_at: string | null;
  last_error: string | null;
};

type SearchParams = Promise<{
  inicio?: string;
  fim?: string;
  status?: string;
}>;

const TIME_ZONE = "America/Sao_Paulo";

function localDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function validDate(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function addDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function getGroup(reminder: Reminder) {
  if (
    reminder.status === "pending" &&
    reminder.claimed_at
  ) {
    return "processing";
  }

  return reminder.status;
}

function getStatus(reminder: Reminder, now: number) {
  if (reminder.status === "simulated") {
    return {
      label: "Simulado",
      style: "bg-emerald-100 text-emerald-800",
    };
  }

  if (reminder.status === "failed") {
    return {
      label: "Falha",
      style: "bg-red-100 text-red-700",
    };
  }

  if (reminder.status === "cancelled") {
    return {
      label: "Cancelado",
      style: "bg-slate-100 text-slate-600",
    };
  }

  if (reminder.claimed_at) {
    const expired =
      new Date(reminder.claimed_at).getTime() <=
      now - 5 * 60 * 1000;

    return {
      label: expired
        ? "Reserva expirada"
        : "Em processamento",
      style: "bg-violet-100 text-violet-800",
    };
  }

  if (
    reminder.next_attempt_at &&
    new Date(reminder.next_attempt_at).getTime() > now
  ) {
    return {
      label: "Nova tentativa",
      style: "bg-amber-100 text-amber-800",
    };
  }

  if (
    new Date(reminder.scheduled_for).getTime() > now
  ) {
    return {
      label: "Programado",
      style: "bg-sky-100 text-sky-800",
    };
  }

  return {
    label: "Aguardando envio",
    style: "bg-amber-100 text-amber-800",
  };
}

async function ReminderContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { supabase } = await requireAdmin();

  const params = await searchParams;

  const now = new Date();
  const timestamp = now.getTime();
  const today = localDate(now);

  const defaultStart = addDays(today, -7);
  const defaultEnd = addDays(today, 7);

  let inicio = validDate(params.inicio)
    ? params.inicio
    : defaultStart;

  let fim = validDate(params.fim)
    ? params.fim
    : defaultEnd;

  let invalidPeriod = false;

  if (fim < inicio || fim > addDays(inicio, 30)) {
    inicio = defaultStart;
    fim = defaultEnd;
    invalidPeriod = true;
  }

  const validStatuses = [
    "all",
    "pending",
    "processing",
    "simulated",
    "failed",
    "cancelled",
  ];

  const filter =
    typeof params.status === "string" &&
    validStatuses.includes(params.status)
      ? params.status
      : "all";

  const pFrom = new Date(
    `${inicio}T00:00:00-03:00`
  ).toISOString();

  const pTo = new Date(
    `${addDays(fim, 1)}T00:00:00-03:00`
  ).toISOString();

  const { data, error } = await supabase.rpc(
    "admin_list_reminders",
    {
      p_from: pFrom,
      p_to: pTo,
    }
  );

  const reminders = (data ?? []) as Reminder[];

  const filteredReminders = reminders.filter(
    (reminder) =>
      filter === "all" ||
      getGroup(reminder) === filter
  );

  const indicators = [
    {
      key: "pending",
      label: "Pendentes",
      icon: Clock,
      color: "bg-amber-100 text-amber-700",
    },
    {
      key: "processing",
      label: "Processando",
      icon: LoaderCircle,
      color: "bg-violet-100 text-violet-700",
    },
    {
      key: "simulated",
      label: "Simulados",
      icon: MailCheck,
      color: "bg-emerald-100 text-emerald-700",
    },
    {
      key: "failed",
      label: "Falhas",
      icon: CircleAlert,
      color: "bg-red-100 text-red-700",
    },
    {
      key: "cancelled",
      label: "Cancelados",
      icon: Ban,
      color: "bg-slate-100 text-slate-600",
    },
  ];

  return (
    <main className="min-w-0 space-y-6">



        {/* TÍTULO */}

        <section className="flex flex-wrap items-center justify-between gap-4">

          <div>

            <h1 className="flex items-center gap-3 text-3xl font-bold">

              <Bell
                size={28}
                className="text-teal-700"
              />

              Monitoramento de lembretes

            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Acompanhe o processamento da fila de notificações.
            </p>

          </div>

          <a
            href="http://127.0.0.1:54324"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-800"
          >
            Abrir Mailpit
            <ExternalLink size={16} />
          </a>

        </section>

        {/* FILTROS */}

        <section className="rounded-2xl border border-slate-200 bg-white p-5">

          <h2 className="mb-4 font-semibold">
            Filtrar lembretes
          </h2>

          <form
            method="get"
            action="/admin/lembretes"
            className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
          >

            <div>

              <label
                htmlFor="inicio"
                className="mb-2 block text-sm text-slate-600"
              >
                Data inicial do envio
              </label>

              <input
                id="inicio"
                name="inicio"
                type="date"
                required
                defaultValue={inicio}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm"
              />

            </div>

            <div>

              <label
                htmlFor="fim"
                className="mb-2 block text-sm text-slate-600"
              >
                Data final do envio
              </label>

              <input
                id="fim"
                name="fim"
                type="date"
                required
                defaultValue={fim}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm"
              />

            </div>

            <div>

              <label
                htmlFor="status"
                className="mb-2 block text-sm text-slate-600"
              >
                Situação
              </label>

              <select
                id="status"
                name="status"
                defaultValue={filter}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm"
              >

                <option value="all">Todos</option>
                <option value="pending">Pendentes</option>
                <option value="processing">
                  Em processamento
                </option>
                <option value="simulated">Simulados</option>
                <option value="failed">Falhas</option>
                <option value="cancelled">Cancelados</option>

              </select>

            </div>

            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Aplicar filtro
            </button>

          </form>

          {invalidPeriod && (

            <p
              role="alert"
              className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"
            >
              Selecione um período válido de até 31 dias.
            </p>

          )}

        </section>

        {error ? (

          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
          >
            Não foi possível carregar os lembretes.
          </div>

        ) : (

          <>

            {/* INDICADORES */}

            <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">

              {indicators.map((indicator) => {

                const Icon = indicator.icon;

                const count = reminders.filter(
                  (reminder) =>
                    getGroup(reminder) === indicator.key
                ).length;

                const href =
                  `/admin/lembretes?inicio=${inicio}` +
                  `&fim=${fim}&status=${indicator.key}`;

                return (

                  <Link
                    key={indicator.key}
                    href={href}
                    className={`rounded-2xl border bg-white p-5 transition hover:border-teal-600 ${
                      filter === indicator.key
                        ? "border-teal-700 ring-1 ring-teal-700"
                        : "border-slate-200"
                    }`}
                  >

                    <div className={`mb-4 w-fit rounded-xl p-3 ${indicator.color}`}>
                      <Icon size={22} />
                    </div>

                    <p className="text-sm text-slate-500">
                      {indicator.label}
                    </p>

                    <p className="mt-2 text-3xl font-bold">
                      {count}
                    </p>

                  </Link>

                );
              })}

            </section>

            {/* TABELA */}

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

              <div className="flex items-center justify-between gap-4 border-b border-slate-200 p-5">

                <div>

                  <h2 className="text-lg font-bold">
                    Fila de lembretes
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Histórico e situação do processamento
                  </p>

                </div>

                <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                  {filteredReminders.length} registros
                </span>

              </div>

              {filteredReminders.length === 0 ? (

                <div className="p-10 text-center">

                  <Bell
                    size={36}
                    className="mx-auto mb-3 text-slate-400"
                  />

                  <p className="text-sm text-slate-600">
                    Nenhum lembrete encontrado.
                  </p>

                </div>

              ) : (

                <div className="overflow-x-auto">

                  <table className="w-full min-w-250 border-collapse text-left text-sm">

                    <thead className="bg-slate-50 text-xs text-slate-500">

                      <tr>
                        <th className="px-4 py-4">Cliente / Serviço</th>
                        <th className="px-4 py-4">Atendimento</th>
                        <th className="px-4 py-4">Envio programado</th>
                        <th className="px-4 py-4">Status</th>
                        <th className="px-4 py-4">Tentativas</th>
                        <th className="px-4 py-4">Processado em</th>
                        <th className="px-4 py-4">Detalhes</th>
                      </tr>

                    </thead>

                    <tbody>

                      {filteredReminders.map(
                        (reminder) => {

                          const status = getStatus(
                            reminder,
                            timestamp
                          );

                          return (

                            <tr
                              key={reminder.reminder_id}
                              className="border-t border-slate-100 align-top hover:bg-slate-50"
                            >

                              <td className="px-4 py-4">

                                <p className="font-semibold">
                                  {reminder.client_name || "Cliente"}
                                </p>

                                <p className="mt-1 text-xs text-slate-500">
                                  {reminder.service_name}
                                </p>

                              </td>

                              <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                                {formatDateTime(reminder.starts_at)}
                              </td>

                              <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                                {formatDateTime(reminder.scheduled_for)}
                              </td>

                              <td className="px-4 py-4">

                                <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${status.style}`}>
                                  {status.label}
                                </span>

                              </td>

                              <td className="px-4 py-4 font-medium">
                                {reminder.attempt_count}/3
                              </td>

                              <td className="whitespace-nowrap px-4 py-4 text-slate-500">
                                {formatDateTime(reminder.processed_at)}
                              </td>

                              <td className="min-w-48 px-4 py-4 text-xs text-slate-500">

                                {reminder.last_error && (
                                  <p className="text-red-600">
                                    {reminder.last_error}
                                  </p>
                                )}

                                {reminder.next_attempt_at && (
                                  <p className="mt-2">
                                    Próxima tentativa:{" "}
                                    {formatDateTime(
                                      reminder.next_attempt_at
                                    )}
                                  </p>
                                )}

                                {!reminder.last_error &&
                                  !reminder.next_attempt_at &&
                                  "—"}

                              </td>

                            </tr>

                          );
                        }
                      )}

                    </tbody>

                  </table>

                </div>

              )}

            </section>

          </>

        )}

      </main>
  );
}

export default function ReminderPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100">

          <p className="text-sm text-slate-600">
            Carregando monitoramento...
          </p>

        </div>
      }
    >
      <ReminderContent searchParams={searchParams} />
    </Suspense>
  );
}
