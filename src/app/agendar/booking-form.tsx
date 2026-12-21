"use client";

import { useActionState, useState } from "react";
import { CalendarCheck, Clock } from "lucide-react";
import { createAppointment } from "./actions";

export type AvailableSlot = {
  id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
};

type Props = {
  serviceName: string;
  slots: AvailableSlot[];
};

const TIME_ZONE = "America/Sao_Paulo";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function BookingForm({
  serviceName,
  slots,
}: Props) {
  const [selectedId, setSelectedId] = useState("");

  const [state, formAction, pending] = useActionState(
    createAppointment,
    {
      message: "",
    }
  );

  const selectedSlot = slots.find(
    (slot) => slot.id === selectedId
  );

  const groupedSlots = new Map<string, AvailableSlot[]>();

  for (const slot of slots) {
    const date = formatDate(slot.starts_at);

    const current = groupedSlots.get(date) ?? [];

    groupedSlots.set(date, [...current, slot]);
  }

  if (slots.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">

        <Clock
          size={32}
          className="mx-auto mb-3 text-slate-400"
        />

        <p className="font-medium text-slate-700">
          Nenhum horário disponível.
        </p>

        <p className="mt-2 text-sm text-slate-500">
          Escolha outro serviço ou consulte novamente mais tarde.
        </p>

      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-6">

      <fieldset disabled={pending}>

        <legend className="mb-5 text-lg font-semibold text-slate-900">
          Escolha um horário
        </legend>

        <div className="space-y-5">

          {Array.from(groupedSlots.entries()).map(
            ([date, daySlots]) => (

              <section
                key={date}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >

                <h3 className="mb-4 text-sm font-semibold capitalize text-slate-700">
                  {date}
                </h3>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">

                  {daySlots.map((slot) => (

                    <label
                      key={slot.id}
                      className="cursor-pointer"
                    >

                      <input
                        type="radio"
                        name="slot_id"
                        value={slot.id}
                        required
                        checked={selectedId === slot.id}
                        onChange={() => setSelectedId(slot.id)}
                        className="peer sr-only"
                      />

                      <span className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-medium text-slate-700 transition hover:border-teal-600 peer-checked:border-teal-700 peer-checked:bg-teal-50 peer-checked:text-teal-800 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600">

                        <Clock size={15} />

                        {formatTime(slot.starts_at)}

                      </span>

                    </label>

                  ))}

                </div>

              </section>

            )
          )}

        </div>

      </fieldset>

      {selectedSlot && (

        <section className="rounded-xl border border-teal-200 bg-teal-50 p-5">

          <h3 className="mb-4 flex items-center gap-2 font-semibold text-teal-900">

            <CalendarCheck size={20} />

            Resumo do agendamento

          </h3>

          <div className="space-y-2 text-sm text-slate-700">

            <p>
              <strong>Serviço: </strong>
              {serviceName}
            </p>

            <p className="capitalize">
              <strong>Data: </strong>
              {formatDate(selectedSlot.starts_at)}
            </p>

            <p>
              <strong>Horário: </strong>
              {formatTime(selectedSlot.starts_at)}
              {" até "}
              {formatTime(selectedSlot.ends_at)}
            </p>

          </div>

        </section>

      )}

      {state.message && (

        <div
          role="alert"
          className="rounded-lg bg-red-50 p-4 text-sm text-red-700"
        >
          {state.message}
        </div>

      )}

      <button
        type="submit"
        disabled={!selectedSlot || pending}
        className="w-full rounded-lg bg-teal-700 px-6 py-4 font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending
          ? "Confirmando agendamento..."
          : "Confirmar agendamento"}
      </button>

    </form>
  );
}