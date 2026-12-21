"use client";

import { useActionState } from "react";
import { Lock, LockOpen } from "lucide-react";
import { changeSlotAvailability } from "./actions";

type Props = {
  slotId: string;
  blocked: boolean;
  occupied: boolean;
  past: boolean;
};

export default function SlotControl({
  slotId,
  blocked,
  occupied,
  past,
}: Props) {
  const [state, formAction, pending] = useActionState(
    changeSlotAvailability,
    {
      success: false,
      message: "",
    }
  );

  if (occupied || past) {
    return (
      <span className="text-xs text-slate-400">
        Indisponível para alteração
      </span>
    );
  }

  return (
    <div className="min-w-40">

      {blocked ? (

        <form
          action={formAction}
          onSubmit={(event) => {
            if (
              !window.confirm(
                "Deseja liberar este horário?"
              )
            ) {
              event.preventDefault();
            }
          }}
        >
          <input
            type="hidden"
            name="slot_id"
            value={slotId}
          />

          <input
            type="hidden"
            name="operation"
            value="release"
          />

          <button
            type="submit"
            disabled={pending}
            className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
          >
            <LockOpen size={14} />

            {pending ? "Liberando..." : "Liberar"}
          </button>
        </form>

      ) : (

        <details>

          <summary className="w-fit cursor-pointer rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100">
            Bloquear
          </summary>

          <form
            action={formAction}
            className="mt-3 space-y-2"
            onSubmit={(event) => {
              if (
                !window.confirm(
                  "Deseja bloquear este horário?"
                )
              ) {
                event.preventDefault();
              }
            }}
          >
            <input
              type="hidden"
              name="slot_id"
              value={slotId}
            />

            <input
              type="hidden"
              name="operation"
              value="block"
            />

            <label
              htmlFor={`reason-${slotId}`}
              className="block text-xs font-medium text-slate-600"
            >
              Motivo do bloqueio
            </label>

            <input
              id={`reason-${slotId}`}
              name="reason"
              type="text"
              required
              maxLength={200}
              placeholder="Ex.: Reunião interna"
              className="w-full min-w-40 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              disabled={pending}
              className="flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              <Lock size={14} />

              {pending
                ? "Bloqueando..."
                : "Confirmar bloqueio"}
            </button>
          </form>

        </details>

      )}

      {state.message && (
        <p
          role="status"
          className={`mt-2 max-w-48 text-xs ${
            state.success
              ? "text-emerald-700"
              : "text-red-600"
          }`}
        >
          {state.message}
        </p>
      )}

    </div>
  );
}