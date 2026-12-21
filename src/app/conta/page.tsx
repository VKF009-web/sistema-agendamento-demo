import { Suspense } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CalendarCheck,
  CalendarPlus,
  Clock,
  LogOut,
  UserRound,
  CheckCircle2,
} from "lucide-react";

import { requireClient } from "@/lib/auth/access";
import { logout } from "@/app/login/actions";

type Appointment = {
  appointment_id: string;
  slot_id: string;
  service_name: string;
  starts_at: string;
  ends_at: string;
  status: string;
  created_at: string;
};

type SearchParams = Promise<{
  novo?: string | string[];
}>;

const TIME_ZONE = "America/Sao_Paulo";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "long",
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
    canceled: "Cancelado",
    no_show: "Não compareceu",
    pending: "Pendente",
    agendado: "Agendado",
    atendido: "Atendido",
    cancelado: "Cancelado",
    faltou: "Não compareceu",
  };

  return labels[status] || status.replaceAll("_", " ");
}

function statusColor(status: string) {
  if (["completed", "atendido"].includes(status)) {
    return "bg-emerald-100 text-emerald-800";
  }

  if (
    ["cancelled", "canceled", "cancelado"].includes(status)
  ) {
    return "bg-red-100 text-red-700";
  }

  if (["no_show", "faltou"].includes(status)) {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-sky-100 text-sky-800";
}

async function AccountContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { supabase, user, profile } =
    await requireClient();

  const params = await searchParams;

  const { data, error } = await supabase.rpc(
    "client_list_appointments"
  );

  const appointments = (data ?? []) as Appointment[];

  const newAppointment = appointments.find(
    (appointment) =>
      appointment.appointment_id === params.novo
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">

      <header className="border-b border-slate-200 bg-white">

        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">

          <Link
            href="/"
            className="flex items-center gap-3"
          >

            <div className="rounded-xl bg-teal-700 p-3 text-white">
              <CalendarDays size={23} />
            </div>

            <span className="text-xl font-bold">
              Agenda<span className="text-teal-700">Flow</span>
            </span>

          </Link>

          <form action={logout}>

            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
            >
              <LogOut size={16} />

              Sair

            </button>

          </form>

        </div>

      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-5 py-8">

        {/* CONTA DO CLIENTE */}

        <section className="rounded-2xl border border-slate-200 bg-white p-6">

          <div className="flex flex-wrap items-center justify-between gap-5">

            <div className="flex items-center gap-4">

              <div className="rounded-xl bg-teal-50 p-4 text-teal-700">
                <UserRound size={28} />
              </div>

              <div>

                <h1 className="text-2xl font-bold">
                  Olá, {profile.display_name || "Cliente"}!
                </h1>

                <p className="mt-1 text-sm text-slate-500">
                  {user.email}
                </p>

              </div>

            </div>

            <Link
              href="/agendar"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
            >

              <CalendarPlus size={18} />

              Novo agendamento

            </Link>

          </div>

        </section>

        {/* CONFIRMAÇÃO DA RESERVA */}

        {newAppointment && (

          <section
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-5"
          >

            <div className="flex items-start gap-3">

              <CheckCircle2
                size={26}
                className="shrink-0 text-emerald-700"
              />

              <div>

                <h2 className="font-semibold text-emerald-800">
                  Agendamento realizado com sucesso!
                </h2>

                <p className="mt-2 text-sm text-emerald-700">
                  {newAppointment.service_name}
                  {" — "}
                  {formatDate(newAppointment.starts_at)}
                  {" às "}
                  {formatTime(newAppointment.starts_at)}
                </p>

              </div>

            </div>

          </section>

        )}

        {/* LISTAGEM */}

        <section>

          <div className="mb-5 flex items-center justify-between gap-3">

            <h2 className="text-xl font-bold">
              Meus agendamentos
            </h2>

            {!error && (
              <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                {appointments.length} registros
              </span>
            )}

          </div>

          {error ? (

            <div
              role="alert"
              className="rounded-xl bg-red-50 p-5 text-sm text-red-700"
            >
              Não foi possível carregar os agendamentos.
            </div>

          ) : appointments.length === 0 ? (

            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">

              <CalendarCheck
                size={40}
                className="mx-auto mb-4 text-slate-400"
              />

              <h3 className="font-semibold text-slate-700">
                Você ainda não possui agendamentos.
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Selecione um serviço para realizar sua primeira reserva.
              </p>

              <Link
                href="/agendar"
                className="mt-5 inline-block rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white"
              >
                Agendar agora
              </Link>

            </div>

          ) : (

            <div className="grid gap-4 md:grid-cols-2">

              {appointments.map((appointment) => (

                <article
                  key={appointment.appointment_id}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >

                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                    <div className="rounded-lg bg-teal-50 p-3 text-teal-700">
                      <CalendarCheck size={22} />
                    </div>

                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColor(appointment.status)}`}>
                      {statusLabel(appointment.status)}
                    </span>

                  </div>

                  <h3 className="mb-4 text-lg font-bold">
                    {appointment.service_name}
                  </h3>

                  <div className="space-y-2 text-sm text-slate-600">

                    <p className="flex items-center gap-2">

                      <CalendarDays size={17} />

                      {formatDate(appointment.starts_at)}

                    </p>

                    <p className="flex items-center gap-2">

                      <Clock size={17} />

                      {formatTime(appointment.starts_at)}
                      {" - "}
                      {formatTime(appointment.ends_at)}

                    </p>

                  </div>

                </article>

              ))}

            </div>

          )}

        </section>

      </main>

    </div>
  );
}

export default function AccountPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100">
          <p className="text-slate-600">
            Carregando sua conta...
          </p>
        </div>
      }
    >
      <AccountContent searchParams={searchParams} />
    </Suspense>
  );
}