"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireClient } from "@/lib/auth/access";

type BookingState = {
  message: string;
};

export async function createAppointment(
  _previousState: BookingState,
  formData: FormData
): Promise<BookingState> {
  const { supabase } = await requireClient();

  const slotId = formData.get("slot_id");

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (
    typeof slotId !== "string" ||
    !uuidPattern.test(slotId)
  ) {
    return {
      message: "Selecione um horário válido.",
    };
  }

  const { data, error } = await supabase.rpc(
    "book_appointment",
    {
      p_slot_id: slotId,
    }
  );

  if (error || typeof data !== "string") {
    revalidatePath("/agendar");

    return {
      message:
        "Não foi possível concluir o agendamento. Confira os horários disponíveis e tente novamente.",
    };
  }

  revalidatePath("/");
  revalidatePath("/agendar");
  revalidatePath("/conta");
  revalidatePath("/admin");

  redirect(`/conta?novo=${encodeURIComponent(data)}`);
}