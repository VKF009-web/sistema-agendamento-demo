"use client";

import { useActionState } from "react";
import { CalendarClock, Settings2 } from "lucide-react";

import {
  changeAppointmentStatus,
  rescheduleAppointment,
} from "./actions";

export type StatusOption = {
  value: string;
  label: string;
};

export type RescheduleSlot = {
  id: string;
  label: string;
};

type Props = {
  appointmentId: string;
  statusOptions: StatusOption[];
  canReschedule: boolean;
  availableSlots: RescheduleSlot[];
};

export default function AppointmentControl({
  appointmentId,
  statusOptions,
  canReschedule,
  availableSlots,
}: Props) {
  const [
    statusState,
    statusAction,
    statusPending,
  ] = useActionState(changeAppointmentStatus, {
    success: false,
    message: "",
  });

  const [
    rescheduleState,
    rescheduleAction,
    reschedulePending,
  ] = useActionState(rescheduleAppointment, {
    success: false,
    message: "",
  });

  const pending = statusPending || reschedulePending;

  const hasActions =
    statusOptions.length > 0 || canReschedule;

  return (
    <div className="min-w-44">

      {hasActions ? (

        <details className="space-y-3">

          <summary className="w-fit cursor-pointer rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100">

            <span className="inline-flex items-center gap-2">

              <Settings2 size={14} />

              Gerenciar

            </span>

          </summary>

          {statusOptions.length > 0 && (

            <form
              action={statusAction}
              className="space-y-2 rounded-lg border border-slate-200 p-3"
              onSubmit={(event) => {
                if (
                  !window.confirm(
                    "Confirma a alteração do status deste atendimento?"
                  )
                ) {
                  event.preventDefault();
                }
              }}
            >

              <input
                type="hidden"
                name="appointment_id"
                value={appointmentId}
              />

              <label
                htmlFor={`status-${appointmentId}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Alterar status
              </label>

              <select
                id={`status-${appointmentId}`}
                name="new_status"
                defaultValue=""
                required
                className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
              >

                <option value="" disabled>
                  Selecionar status
                </option>

                {statusOptions.map((option) => (

                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>

                ))}

              </select>

              <button
                type="submit"
                disabled={pending}
                className="w-full rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {statusPending
                  ? "Atualizando..."
                  : "Salvar status"}
              </button>

            </form>

          )}

          {canReschedule && (

            <form
              action={rescheduleAction}
              className="space-y-2 rounded-lg border border-slate-200 p-3"
              onSubmit={(event) => {
                if (
                  !window.confirm(
                    "Confirma a remarcação? O horário anterior ficará bloqueado até a liberação manual."
                  )
                ) {
                  event.preventDefault();
                }
              }}
            >

              <input
                type="hidden"
                name="appointment_id"
                value={appointmentId}
              />

              <label
                htmlFor={`reschedule-${appointmentId}`}
                className="flex items-center gap-2 text-xs font-semibold text-slate-700"
              >
                <CalendarClock size={15} />

                Remarcar atendimento
              </label>

              {availableSlots.length > 0 ? (

                <>

                  <select
                    id={`reschedule-${appointmentId}`}
                    name="new_slot_id"
                    required
                    defaultValue=""
                    className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
                  >

                    <option value="" disabled>
                      Selecione o novo horário
                    </option>

                    {availableSlots.map((slot) => (

                      <option
                        key={slot.id}
                        value={slot.id}
                      >
                        {slot.label}
                      </option>

                    ))}

                  </select>

                  <button
                    type="submit"
                    disabled={pending}
                    className="w-full rounded-lg bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
                  >
                    {reschedulePending
                      ? "Remarcando..."
                      : "Confirmar remarcação"}
                  </button>

                </>

              ) : (

                <p className="text-xs text-slate-500">
                  Não há horários disponíveis para este serviço
                  no período selecionado. Amplie o filtro de datas.
                </p>

              )}

            </form>

          )}

        </details>

      ) : (

        <span className="text-xs text-slate-400">
          Atendimento finalizado
        </span>

      )}

      {statusState.message && (

        <p
          role="status"
          className={`mt-2 max-w-56 text-xs ${
            statusState.success
              ? "text-emerald-700"
              : "text-red-600"
          }`}
        >
          {statusState.message}
        </p>

      )}

      {rescheduleState.message && (

        <p
          role="status"
          className={`mt-2 max-w-56 text-xs ${
            rescheduleState.success
              ? "text-emerald-700"
              : "text-red-600"
          }`}
        >
          {rescheduleState.message}
        </p>

      )}

    </div>
  );
}