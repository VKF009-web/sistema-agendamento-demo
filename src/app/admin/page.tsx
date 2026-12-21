import { Suspense } from "react";

import { CalendarCheck, Clock, Ban, Users } from "lucide-react";

import { requireAdmin } from "@/lib/auth/access";

import SlotControl from "./slot-control";

import AppointmentControl, {
  type StatusOption,
} from "./appointment-control";

type SearchParams = Promise<{
  inicio?: string;
  fim?: string;
}>;

type Appointment = {
  appointment_id: string;
  slot_id: string;
  service_name: string;
  client_name: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  created_at: string;
};

type Slot = {
  slot_id: string;
  service_id: string;
  service_name: string;
  starts_at: string;
  ends_at: string;
  is_blocked: boolean;
  block_reason: string | null;
  occupied: boolean;
};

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

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    scheduled: "Agendado",
    confirmed: "Confirmado",
    completed: "Atendido",
    cancelled: "Cancelado",
    no_show: "Não compareceu",
  };

  return labels[status] || status;
}

function statusStyle(status: string) {
  const styles: Record<string, string> = {
    scheduled: "bg-sky-100 text-sky-800",
    confirmed: "bg-violet-100 text-violet-800",
    completed: "bg-emerald-100 text-emerald-800",
    cancelled: "bg-red-100 text-red-700",
    no_show: "bg-amber-100 text-amber-800",
  };

  return styles[status] || "bg-slate-100 text-slate-600";
}

// REGRAS DE TRANSIÇÃO

function getStatusOptions(
  appointment: Appointment,
  now: number
): StatusOption[] {
  const active = ["scheduled", "confirmed"].includes(
    appointment.status
  );

  if (!active) {
    return [];
  }

  const startsAt = new Date(
    appointment.starts_at
  ).getTime();

  const endsAt = new Date(
    appointment.ends_at
  ).getTime();

  const options: StatusOption[] = [];

  if (
    appointment.status === "scheduled" &&
    now < endsAt
  ) {
    options.push({
      value: "confirmed",
      label: "Confirmar atendimento",
    });
  }

  if (now >= startsAt) {
    options.push({
      value: "completed",
      label: "Registrar como atendido",
    });
  }

  if (now >= endsAt) {
    options.push({
      value: "no_show",
      label: "Registrar ausência",
    });
  }

  options.push({
    value: "cancelled",
    label: "Cancelar agendamento",
  });

  return options;
}

async function AdminContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { supabase, profile } = await requireAdmin();

  const params = await searchParams;

  const now = new Date();
  const timestamp = now.getTime();
  const today = localDate(now);

  let inicio = validDate(params.inicio)
    ? params.inicio
    : today;

  let fim = validDate(params.fim)
    ? params.fim
    : addDays(inicio, 6);

  let invalidPeriod = false;

  if (fim < inicio || fim > addDays(inicio, 30)) {
    inicio = today;
    fim = addDays(today, 6);
    invalidPeriod = true;
  }

  const pFrom = new Date(
    `${inicio}T00:00:00-03:00`
  ).toISOString();

  const pTo = new Date(
    `${addDays(fim, 1)}T00:00:00-03:00`
  ).toISOString();

  const [appointmentsResult, slotsResult] =
    await Promise.all([
      supabase.rpc("admin_list_appointments", {
        p_from: pFrom,
        p_to: pTo,
      }),

      supabase.rpc("admin_list_slots", {
        p_from: pFrom,
        p_to: pTo,
      }),
    ]);

  const loadError =
    appointmentsResult.error || slotsResult.error;

  const appointments =
    (appointmentsResult.data ?? []) as Appointment[];

  const slots =
    (slotsResult.data ?? []) as Slot[];

  appointments.sort(
    (a, b) =>
      new Date(a.starts_at).getTime() -
      new Date(b.starts_at).getTime()
  );

  slots.sort(
    (a, b) =>
      new Date(a.starts_at).getTime() -
      new Date(b.starts_at).getTime()
  );

  const availableSlots = slots.filter(
    (slot) =>
      !slot.is_blocked &&
      !slot.occupied &&
      new Date(slot.starts_at).getTime() > timestamp
  );

  const occupiedSlots = slots.filter(
    (slot) => slot.occupied
  );

  const blockedSlots = slots.filter(
    (slot) => slot.is_blocked
  );

  const slotsById = new Map(
    slots.map((slot) => [slot.slot_id, slot])
  );

  const indicators = [
    {
      label: "Atendimentos no período",
      value: appointments.length,
      icon: CalendarCheck,
      color: "bg-sky-100 text-sky-700",
    },
    {
      label: "Horários disponíveis",
      value: availableSlots.length,
      icon: Clock,
      color: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "Horários ocupados",
      value: occupiedSlots.length,
      icon: Users,
      color: "bg-violet-100 text-violet-700",
    },
    {
      label: "Horários bloqueados",
      value: blockedSlots.length,
      icon: Ban,
      color: "bg-amber-100 text-amber-700",
    },
  ];

  return (
    <main className="min-w-0 space-y-6">

          <section id="visao-geral">

            <h1 className="text-3xl font-bold tracking-tight">
              Visão geral
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Olá, {profile.display_name || "Administradora"}.
              Acompanhe os atendimentos e horários.
            </p>

          </section>

          {/* FILTRO DE PERÍODO */}

          <section className="rounded-2xl border border-slate-200 bg-white p-5">

            <h2 className="mb-4 text-base font-semibold">
              Período de consulta
            </h2>

            <form
              method="get"
              action="/admin"
              className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]"
            >

              <div>

                <label
                  htmlFor="inicio"
                  className="mb-2 block text-sm text-slate-600"
                >
                  Data inicial
                </label>

                <input
                  id="inicio"
                  name="inicio"
                  type="date"
                  required
                  defaultValue={inicio}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                />

              </div>

              <div>

                <label
                  htmlFor="fim"
                  className="mb-2 block text-sm text-slate-600"
                >
                  Data final
                </label>

                <input
                  id="fim"
                  name="fim"
                  type="date"
                  required
                  defaultValue={fim}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
                />

              </div>

              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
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

          {loadError ? (

            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
            >
              Não foi possível carregar os dados do painel.
            </div>

          ) : (

            <>

              {/* INDICADORES */}

              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

                {indicators.map((indicator) => {
                  const Icon = indicator.icon;

                  return (

                    <div
                      key={indicator.label}
                      className="rounded-2xl border border-slate-200 bg-white p-5"
                    >

                      <div className={`mb-4 w-fit rounded-xl p-3 ${indicator.color}`}>
                        <Icon size={22} />
                      </div>

                      <p className="text-sm text-slate-500">
                        {indicator.label}
                      </p>

                      <p className="mt-2 text-3xl font-bold">
                        {indicator.value}
                      </p>

                    </div>

                  );
                })}

              </section>

              {/* GERENCIAMENTO DOS ATENDIMENTOS */}

              <section
                id="atendimentos"
                className="scroll-mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >

                <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-5">

                  <div>

                    <h2 className="text-lg font-bold">
                      Atendimentos
                    </h2>

                    <p className="text-xs text-slate-500">
                      Gerencie os agendamentos do período.
                    </p>

                  </div>

                  <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                    {appointments.length} registros
                  </span>

                </div>

                {appointments.length === 0 ? (

                  <div className="p-10 text-center">

                    <CalendarCheck
                      size={32}
                      className="mx-auto mb-3 text-slate-400"
                    />

                    <p className="text-sm text-slate-600">
                      Nenhum atendimento encontrado.
                    </p>

                  </div>

                ) : (

                  <div className="overflow-x-auto">

                    <table className="w-full min-w-230 border-collapse text-left text-sm">

                      <thead className="bg-slate-50 text-xs text-slate-500">

                        <tr>
                          <th className="px-4 py-4">Cliente</th>
                          <th className="px-4 py-4">Serviço</th>
                          <th className="px-4 py-4">Data</th>
                          <th className="px-4 py-4">Horário</th>
                          <th className="px-4 py-4">Status</th>
                          <th className="px-4 py-4">Ações</th>
                        </tr>

                      </thead>

                      <tbody>

                        {appointments.map((appointment) => {
                          const currentSlot = slotsById.get(
                            appointment.slot_id
                          );

                          const canReschedule =
                            ["scheduled", "confirmed"].includes(
                              appointment.status
                            ) &&
                            new Date(
                              appointment.starts_at
                            ).getTime() > timestamp;

                          const targets = canReschedule
                            ? availableSlots
                                .filter(
                                  (slot) =>
                                    slot.service_id ===
                                      currentSlot?.service_id &&
                                    slot.slot_id !== appointment.slot_id
                                )
                                .map((slot) => ({
                                  id: slot.slot_id,
                                  label:
                                    `${formatDate(slot.starts_at)} às ` +
                                    `${formatTime(slot.starts_at)} - ` +
                                    formatTime(slot.ends_at),
                                }))
                            : [];

                          return (

                            <tr
                              key={appointment.appointment_id}
                              className="border-t border-slate-100 align-top hover:bg-slate-50"
                            >

                              <td className="px-4 py-4 font-semibold">
                                {appointment.client_name || "Cliente"}
                              </td>

                              <td className="px-4 py-4 text-slate-600">
                                {appointment.service_name}
                              </td>

                              <td className="whitespace-nowrap px-4 py-4">
                                {formatDate(appointment.starts_at)}
                              </td>

                              <td className="whitespace-nowrap px-4 py-4">
                                {formatTime(appointment.starts_at)}
                              </td>

                              <td className="px-4 py-4">

                                <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(appointment.status)}`}>
                                  {statusLabel(appointment.status)}
                                </span>

                              </td>

                              <td className="px-4 py-4">

                                <AppointmentControl
                                  appointmentId={
                                    appointment.appointment_id
                                  }
                                  statusOptions={getStatusOptions(
                                    appointment,
                                    timestamp
                                  )}
                                  canReschedule={canReschedule}
                                  availableSlots={targets}
                                />

                              </td>

                            </tr>

                          );
                        })}

                      </tbody>

                    </table>

                  </div>

                )}

              </section>

              {/* GESTÃO DE HORÁRIOS */}

              <section
                id="horarios"
                className="scroll-mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >

                <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-5">

                  <div>

                    <h2 className="text-lg font-bold">
                      Gestão de horários
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Consulte, bloqueie e libere horários.
                    </p>

                  </div>

                  <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                    {slots.length} horários
                  </span>

                </div>

                {slots.length === 0 ? (

                  <div className="p-10 text-center">

                    <Clock
                      size={32}
                      className="mx-auto mb-3 text-slate-400"
                    />

                    <p className="text-sm text-slate-500">
                      Nenhum horário encontrado.
                    </p>

                  </div>

                ) : (

                  <div className="overflow-x-auto">

                    <table className="w-full min-w-230 border-collapse text-left text-sm">

                      <thead className="bg-slate-50 text-xs text-slate-500">

                        <tr>
                          <th className="px-4 py-4">Serviço</th>
                          <th className="px-4 py-4">Data</th>
                          <th className="px-4 py-4">Horário</th>
                          <th className="px-4 py-4">Situação</th>
                          <th className="px-4 py-4">Motivo</th>
                          <th className="px-4 py-4">Ações</th>
                        </tr>

                      </thead>

                      <tbody>

                        {slots.map((slot) => {
                          const past =
                            new Date(slot.starts_at).getTime() <=
                            timestamp;

                          const label = slot.occupied
                            ? "Ocupado"
                            : slot.is_blocked
                              ? "Bloqueado"
                              : past
                                ? "Encerrado"
                                : "Disponível";

                          const color = slot.occupied
                            ? "bg-sky-100 text-sky-800"
                            : slot.is_blocked
                              ? "bg-amber-100 text-amber-800"
                              : past
                                ? "bg-slate-100 text-slate-600"
                                : "bg-emerald-100 text-emerald-800";

                          return (

                            <tr
                              key={slot.slot_id}
                              className="border-t border-slate-100 align-top hover:bg-slate-50"
                            >

                              <td className="px-4 py-4 font-medium">
                                {slot.service_name}
                              </td>

                              <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                                {formatDate(slot.starts_at)}
                              </td>

                              <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                                {formatTime(slot.starts_at)}
                                {" - "}
                                {formatTime(slot.ends_at)}
                              </td>

                              <td className="px-4 py-4">

                                <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${color}`}>
                                  {label}
                                </span>

                              </td>

                              <td className="px-4 py-4 text-xs text-slate-500">
                                {slot.block_reason || "—"}
                              </td>

                              <td className="px-4 py-4">

                                <SlotControl
                                  slotId={slot.slot_id}
                                  blocked={slot.is_blocked}
                                  occupied={slot.occupied}
                                  past={past}
                                />

                              </td>

                            </tr>

                          );
                        })}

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

export default function AdminPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100">

          <p className="text-sm text-slate-600">
            Carregando painel administrativo...
          </p>

        </div>
      }
    >
      <AdminContent searchParams={searchParams} />
    </Suspense>
  );
}