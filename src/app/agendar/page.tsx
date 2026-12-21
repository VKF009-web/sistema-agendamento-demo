import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  CheckCircle2,
} from "lucide-react";

import { requireClient } from "@/lib/auth/access";

import BookingForm, {
  type AvailableSlot,
} from "./booking-form";

type Service = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
};

type SearchParams = Promise<{
  servico?: string | string[];
}>;

async function BookingContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { supabase } = await requireClient();

  const params = await searchParams;

  const { data, error } = await supabase
    .from("services")
    .select("id, name, description, duration_minutes")
    .eq("active", true)
    .order("name");

  const services = (data ?? []) as Service[];

  const selectedService =
    services.find(
      (service) => service.id === params.servico
    ) ?? services[0];

  let slots: AvailableSlot[] = [];
  let slotsError = false;

  if (!error && selectedService) {
    const result = await supabase.rpc(
      "get_available_slots",
      {
        p_service_id: selectedService.id,
      }
    );

    slotsError = Boolean(result.error);

    slots = (result.data ?? []) as AvailableSlot[];

    slots.sort(
      (a, b) =>
        new Date(a.starts_at).getTime() -
        new Date(b.starts_at).getTime()
    );
  }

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

          <Link
            href="/conta"
            className="text-sm font-semibold text-teal-700"
          >
            Minha conta
          </Link>

        </div>

      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-5 py-8">

        <Link
          href="/conta"
          className="inline-flex items-center gap-2 text-sm text-slate-600"
        >
          <ArrowLeft size={16} />
          Voltar para minha conta
        </Link>

        <section>

          <h1 className="text-3xl font-bold tracking-tight">
            Novo agendamento
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Selecione um serviço e reserve o horário
            mais conveniente para você.
          </p>

        </section>

        {error ? (

          <div
            role="alert"
            className="rounded-xl bg-red-50 p-5 text-sm text-red-700"
          >
            Não foi possível carregar os serviços.
          </div>

        ) : services.length === 0 ? (

          <div className="rounded-xl bg-white p-6 text-slate-600">
            Nenhum serviço disponível no momento.
          </div>

        ) : (

          <>

            <section>

              <h2 className="mb-4 text-lg font-semibold">
                Escolha um serviço
              </h2>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">

                {services.map((service) => {
                  const selected =
                    service.id === selectedService?.id;

                  return (

                    <Link
                      key={service.id}
                      href={`/agendar?servico=${service.id}`}
                      aria-current={
                        selected ? "true" : undefined
                      }
                      className={`relative rounded-xl border bg-white p-5 transition hover:border-teal-600 ${
                        selected
                          ? "border-teal-700 ring-1 ring-teal-700"
                          : "border-slate-200"
                      }`}
                    >

                      <div className="mb-4 flex items-start justify-between">

                        <div className="w-fit rounded-lg bg-teal-50 p-3 text-teal-700">
                          <CalendarDays size={22} />
                        </div>

                        {selected && (
                          <CheckCircle2
                            size={21}
                            className="text-teal-700"
                          />
                        )}

                      </div>

                      <h3 className="font-bold text-slate-900">
                        {service.name}
                      </h3>

                      {service.description && (
                        <p className="mt-2 text-sm text-slate-500">
                          {service.description}
                        </p>
                      )}

                      <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">

                        <Clock size={15} />

                        {service.duration_minutes} minutos

                      </div>

                    </Link>

                  );
                })}

              </div>

            </section>

            {selectedService && (

              slotsError ? (

                <div
                  role="alert"
                  className="rounded-lg bg-red-50 p-5 text-sm text-red-700"
                >
                  Não foi possível consultar os horários.
                </div>

              ) : (

                <BookingForm
                  key={selectedService.id}
                  serviceName={selectedService.name}
                  slots={slots}
                />

              )

            )}

          </>

        )}

      </main>

    </div>
  );
}

export default function BookingPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100">
          <p className="text-slate-600">
            Carregando serviços...
          </p>
        </div>
      }
    >
      <BookingContent searchParams={searchParams} />
    </Suspense>
  );
}