
import { Suspense } from "react";
import { connection } from "next/server";

import { BarChart3, CalendarCheck, CalendarDays, CheckCircle2, Clock, Users, UserX, XCircle } from "lucide-react";

import { requireAdmin } from "@/lib/auth/access";
import { createServerSupabase as createClient } from "@/lib/supabase/server";

type AppointmentSummary = {
  total: number;
  scheduled: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  no_show: number;
};

type SlotSummary = {
  total: number;
  blocked: number;
  usable: number;
  occupied: number;
};

type ServiceSummary = AppointmentSummary & {
  service_id: string;
  service_name: string;
};

type DailySummary = {
  day: string;
  total: number;
  completed: number;
  no_show: number;
};

type Report = {
  appointments: AppointmentSummary;
  slots: SlotSummary;
  by_service: ServiceSummary[];
  by_day: DailySummary[];
};

type SearchParams = {
  inicio?: string | string[];
  fim?: string | string[];
};

type PageProps = {
  searchParams: Promise<SearchParams>;
};

const numberFormatter = new Intl.NumberFormat("pt-BR");

function formatNumber(value: number) {
  return numberFormatter.format(value);
}

function getToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function addDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function isValidDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-");

  return `${day}/${month}/${year}`;
}

function formatPercentage(
  numerator: number,
  denominator: number
) {
  if (denominator === 0) {
    return "—";
  }

  return new Intl.NumberFormat("pt-BR", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(numerator / denominator);
}

function ReportSummary({ report }: { report: Report }) {
  const appointments = report.appointments;
  const slots = report.slots;

  const cards = [
    {
      label: "Total de agendamentos",
      value: formatNumber(appointments.total),
      description: "Todos os registros do período",
      icon: CalendarDays,
      color: "bg-sky-50 text-sky-700",
    },
    {
      label: "Atendimentos realizados",
      value: formatNumber(appointments.completed),
      description: "Atendimentos concluídos",
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Cancelamentos",
      value: formatNumber(appointments.cancelled),
      description: "Agendamentos cancelados",
      icon: XCircle,
      color: "bg-red-50 text-red-700",
    },
    {
      label: "Faltas",
      value: formatNumber(appointments.no_show),
      description: "Clientes que não compareceram",
      icon: UserX,
      color: "bg-amber-50 text-amber-700",
    },
    {
      label: "Taxa de comparecimento",
      value: formatPercentage(
        appointments.completed,
        appointments.completed + appointments.no_show
      ),
      description: "Entre realizados e faltas",
      icon: Users,
      color: "bg-violet-50 text-violet-700",
    },
    {
      label: "Taxa de ocupação",
      value: formatPercentage(
        slots.occupied,
        slots.usable
      ),
      description: "Dos horários não bloqueados",
      icon: CalendarCheck,
      color: "bg-teal-50 text-teal-700",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <article
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div
              className={`mb-4 inline-flex rounded-xl p-3 ${card.color}`}
            >
              <Icon size={22} />
            </div>

            <p className="text-sm font-medium text-slate-500">
              {card.label}
            </p>

            <p className="mt-2 text-3xl font-bold text-slate-900">
              {card.value}
            </p>

            <p className="mt-2 text-xs text-slate-500">
              {card.description}
            </p>
          </article>
        );
      })}
    </div>
  );
}

function StatusSummary({
  appointments,
}: {
  appointments: AppointmentSummary;
}) {
  const statuses = [
    {
      label: "Agendados",
      value: appointments.scheduled,
      color: "bg-sky-500",
    },
    {
      label: "Confirmados",
      value: appointments.confirmed,
      color: "bg-indigo-500",
    },
    {
      label: "Realizados",
      value: appointments.completed,
      color: "bg-emerald-500",
    },
    {
      label: "Cancelados",
      value: appointments.cancelled,
      color: "bg-red-500",
    },
    {
      label: "Faltas",
      value: appointments.no_show,
      color: "bg-amber-500",
    },
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-slate-900">
        Distribuição por status
      </h2>

      <div className="mt-6 space-y-4">
        {statuses.map((status) => {
          const percentage =
            appointments.total > 0
              ? (status.value / appointments.total) * 100
              : 0;

          return (
            <div key={status.label}>
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-slate-600">
                  {status.label}
                </span>

                <span className="font-semibold text-slate-900">
                  {formatNumber(status.value)}
                </span>
              </div>

              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${status.color}`}
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SlotReport({ slots }: { slots: SlotSummary }) {
  const items = [
    {
      label: "Total de horários",
      value: slots.total,
      color: "text-slate-900",
    },
    {
      label: "Horários não bloqueados",
      value: slots.usable,
      color: "text-teal-700",
    },
    {
      label: "Horários ocupados",
      value: slots.occupied,
      color: "text-sky-700",
    },
    {
      label: "Horários sem reserva e não bloqueados",
      value: slots.usable - slots.occupied,
      color: "text-emerald-700",
    },
    {
      label: "Horários bloqueados",
      value: slots.blocked,
      color: "text-amber-700",
    },
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-center gap-2">
        <Clock size={20} className="text-teal-700" />

        <h2 className="text-lg font-semibold text-slate-900">
          Ocupação da agenda
        </h2>
      </div>

      <div className="mt-5 divide-y divide-slate-100">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between gap-4 py-4"
          >
            <span className="text-sm text-slate-600">
              {item.label}
            </span>

            <span className={`text-lg font-bold ${item.color}`}>
              {formatNumber(item.value)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DailyChart({ days }: { days: DailySummary[] }) {
  const maximum = Math.max(
    1,
    ...days.map((day) => day.total)
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-slate-900">
        Agendamentos por dia
      </h2>

      <p className="mt-1 text-sm text-slate-500">
        Distribuição dos agendamentos no período selecionado.
      </p>

      <div className="mt-6 space-y-3">
        {days.map((day) => {
          const [, month, date] = day.day.split("-");

          return (
            <div
              key={day.day}
              className="grid grid-cols-[48px_1fr_48px] items-center gap-3"
            >
              <span className="text-xs font-medium text-slate-600">
                {date}/{month}
              </span>

              <div className="h-5 overflow-hidden rounded-md bg-slate-100">
                <div
                  className="h-full rounded-md bg-teal-600"
                  style={{
                    width: `${(day.total / maximum) * 100}%`,
                  }}
                />
              </div>

              <span className="text-right text-sm font-semibold text-slate-700">
                {formatNumber(day.total)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ServiceReport({
  services,
}: {
  services: ServiceSummary[];
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          Desempenho por serviço
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Serviços com agendamentos no período.
        </p>
      </div>

      {services.length === 0 ? (
        <div className="border-t border-slate-100 px-6 py-12 text-center text-sm text-slate-500">
          Nenhum agendamento encontrado no período.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-4 font-medium">
                  Serviço
                </th>

                <th className="px-4 py-4 text-center font-medium">
                  Total
                </th>

                <th className="px-4 py-4 text-center font-medium">
                  Agendados
                </th>

                <th className="px-4 py-4 text-center font-medium">
                  Confirmados
                </th>

                <th className="px-4 py-4 text-center font-medium">
                  Realizados
                </th>

                <th className="px-4 py-4 text-center font-medium">
                  Cancelados
                </th>

                <th className="px-4 py-4 text-center font-medium">
                  Faltas
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {services.map((service) => (
                <tr
                  key={service.service_id}
                  className="hover:bg-slate-50"
                >
                  <td className="px-5 py-4 font-medium text-slate-900">
                    {service.service_name}
                  </td>

                  <td className="px-4 py-4 text-center font-bold text-slate-900">
                    {service.total}
                  </td>

                  <td className="px-4 py-4 text-center text-sky-700">
                    {service.scheduled}
                  </td>

                  <td className="px-4 py-4 text-center text-indigo-700">
                    {service.confirmed}
                  </td>

                  <td className="px-4 py-4 text-center text-emerald-700">
                    {service.completed}
                  </td>

                  <td className="px-4 py-4 text-center text-red-700">
                    {service.cancelled}
                  </td>

                  <td className="px-4 py-4 text-center text-amber-700">
                    {service.no_show}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

async function ReportsContent({
  searchParams,
}: PageProps) {
  await connection();
  await requireAdmin();

  const params = await searchParams;

  const today = getToday();

  const start =
    typeof params.inicio === "string"
      ? params.inicio
      : addDays(today, -7);

  const end =
    typeof params.fim === "string"
      ? params.fim
      : addDays(today, 7);

  let errorMessage = "";
  let report: Report | null = null;

  if (!isValidDate(start) || !isValidDate(end)) {
    errorMessage = "Informe datas válidas.";
  } else {
    const difference =
      (
        Date.parse(`${end}T00:00:00Z`) -
        Date.parse(`${start}T00:00:00Z`)
      ) / 86400000;

    if (difference < 0) {
      errorMessage =
        "A data final não pode ser anterior à data inicial.";
    } else if (difference > 30) {
      errorMessage =
        "Selecione um período de até 31 dias.";
    }
  }

  if (!errorMessage) {
    const supabase = await createClient();

    const { data, error } = await supabase.rpc(
      "admin_get_report",
      {
        p_from: start,
        p_to: end,
      }
    );

    if (error || !data) {
      errorMessage =
        "Não foi possível carregar os relatórios. Tente novamente.";
    } else {
      report = data as Report;
    }
  }

  return (
    <main className="min-w-0 space-y-6">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-teal-100 p-3 text-teal-700">
            <BarChart3 size={27} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Relatórios gerenciais
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Acompanhe o desempenho dos serviços e dos atendimentos.
            </p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">
            Período de consulta
          </h2>

          <form
            action="/admin/relatorios"
            method="get"
            className="mt-4 grid grid-cols-1 items-end gap-4 md:grid-cols-[1fr_1fr_auto]"
          >
            <div>
              <label
                htmlFor="inicio"
                className="mb-2 block text-sm font-medium text-slate-600"
              >
                Data inicial
              </label>

              <input
                id="inicio"
                name="inicio"
                type="date"
                required
                defaultValue={start}
                className="box-border w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="fim"
                className="mb-2 block text-sm font-medium text-slate-600"
              >
                Data final
              </label>

              <input
                id="fim"
                name="fim"
                type="date"
                required
                defaultValue={end}
                className="box-border w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-teal-600"
              />
            </div>

            <button
              type="submit"
              className="cursor-pointer rounded-lg border-0 bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Aplicar filtro
            </button>
          </form>

          <p className="mt-3 text-xs text-slate-500">
            Período máximo de 31 dias. Horário de Brasília.
          </p>
        </section>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        {report && (
          <>
            <p className="text-sm font-medium text-slate-500">
              Resultados de {formatDate(start)} até{" "}
              {formatDate(end)}
            </p>

            <ReportSummary report={report} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <StatusSummary
                appointments={report.appointments}
              />

              <SlotReport slots={report.slots} />
            </div>

            <DailyChart days={report.by_day} />

            <ServiceReport
              services={report.by_service}
            />
          </>
        )}
      </main>
  );
}

export default function ReportsPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100">
          <p className="text-sm text-slate-500">
            Carregando relatórios...
          </p>
        </div>
      }
    >
      <ReportsContent {...props} />
    </Suspense>
  );
}