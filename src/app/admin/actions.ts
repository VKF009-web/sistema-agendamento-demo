"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/access";

type ActionState = {
  success: boolean;
  message: string;
};

function isUUID(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

function refreshAgenda() {
  revalidatePath("/admin");
  revalidatePath("/conta");
  revalidatePath("/agendar");
  revalidatePath("/");
}

function getErrorMessage(message?: string) {
  const messages: Record<string, string> = {
    "Status invalido":
      "Status inválido.",

    "Agendamento inexistente":
      "Agendamento não encontrado.",

    "Agendamento alterado. Tente novamente":
      "O agendamento foi alterado. Tente novamente.",

    "Transicao de status invalida":
      "Essa alteração de status não é permitida.",

    "Horario ja encerrado":
      "O horário já foi encerrado.",

    "Atendimento ainda nao iniciado":
      "O atendimento ainda não foi iniciado.",

    "Horario ainda nao encerrado":
      "O horário ainda não foi encerrado.",

    "Agendamento nao pode ser remarcado":
      "Este agendamento não pode ser remarcado.",

    "Os horarios devem pertencer ao mesmo servico":
      "Selecione um horário do mesmo serviço.",

    "Servico indisponivel":
      "O serviço não está disponível.",

    "Atendimento original ja iniciado":
      "O atendimento original já foi iniciado.",

    "Novo horario expirado":
      "O novo horário já expirou.",

    "Novo horario bloqueado":
      "O novo horário está bloqueado.",

    "Novo horario ja reservado":
      "O novo horário já está ocupado.",
  };

  return (
    messages[message ?? ""] ||
    "Não foi possível concluir a operação. Atualize a página e tente novamente."
  );
}

// BLOQUEIO E LIBERAÇÃO

export async function changeSlotAvailability(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase } = await requireAdmin();

  const slotId = formData.get("slot_id");
  const operation = formData.get("operation");
  const reason = formData.get("reason");

  if (!isUUID(slotId)) {
    return {
      success: false,
      message: "Horário inválido.",
    };
  }

  if (operation !== "block" && operation !== "release") {
    return {
      success: false,
      message: "Operação inválida.",
    };
  }

  const blocked = operation === "block";

  const cleanReason =
    typeof reason === "string" ? reason.trim() : "";

  if (blocked && !cleanReason) {
    return {
      success: false,
      message: "Informe o motivo do bloqueio.",
    };
  }

  if (blocked && cleanReason.length > 200) {
    return {
      success: false,
      message: "O motivo deve ter até 200 caracteres.",
    };
  }

  const { data, error } = await supabase.rpc(
    "admin_set_slot_blocked",
    {
      p_slot_id: slotId,
      p_blocked: blocked,
      p_reason: blocked ? cleanReason : null,
    }
  );

  if (error || data !== true) {
    return {
      success: false,
      message: getErrorMessage(error?.message),
    };
  }

  refreshAgenda();

  return {
    success: true,
    message: blocked
      ? "Horário bloqueado com sucesso."
      : "Horário liberado com sucesso.",
  };
}

// ALTERAÇÃO DE STATUS

export async function changeAppointmentStatus(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase } = await requireAdmin();

  const appointmentId = formData.get("appointment_id");
  const newStatus = formData.get("new_status");

  const allowedStatuses = [
    "confirmed",
    "completed",
    "cancelled",
    "no_show",
  ];

  if (
    !isUUID(appointmentId) ||
    typeof newStatus !== "string" ||
    !allowedStatuses.includes(newStatus)
  ) {
    return {
      success: false,
      message: "Dados inválidos.",
    };
  }

  const { data, error } = await supabase.rpc(
    "admin_set_appointment_status",
    {
      p_appointment_id: appointmentId,
      p_new_status: newStatus,
    }
  );

  if (error || data !== true) {
    refreshAgenda();

    return {
      success: false,
      message: getErrorMessage(error?.message),
    };
  }

  refreshAgenda();

  return {
    success: true,
    message: "Status atualizado com sucesso.",
  };
}

// REMARCAÇÃO

export async function rescheduleAppointment(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { supabase } = await requireAdmin();

  const appointmentId = formData.get("appointment_id");
  const newSlotId = formData.get("new_slot_id");

  if (
    !isUUID(appointmentId) ||
    !isUUID(newSlotId)
  ) {
    return {
      success: false,
      message: "Selecione um horário válido.",
    };
  }

  const { data, error } = await supabase.rpc(
    "admin_reschedule_appointment",
    {
      p_appointment_id: appointmentId,
      p_new_slot_id: newSlotId,
    }
  );

  if (error || data !== true) {
    refreshAgenda();

    return {
      success: false,
      message: getErrorMessage(error?.message),
    };
  }

  refreshAgenda();

  return {
    success: true,
    message: "Agendamento remarcado com sucesso.",
  };
}