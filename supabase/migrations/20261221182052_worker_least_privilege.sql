-- =====================================================
-- AgendaFlow - Worker Least Privilege
-- Isolamento dos privilegios do worker
-- =====================================================

-- 1. Revogar todo acesso direto do service_role
-- as tabelas do AgendaFlow.

revoke all privileges
on table
    public.appointments,
    public.audit_logs,
    public.profiles,
    public.reminders,
    public.services,
    public.time_slots
from service_role;

-- 2. Revogar acesso as funcoes que nao fazem
-- parte do fluxo de processamento de lembretes.

revoke all privileges
on function
    public.admin_get_report(date, date),

    public.admin_list_appointments(
        timestamptz, timestamptz
    ),

    public.admin_list_slots(
        timestamptz, timestamptz
    ),

    public.admin_list_reminders(
        timestamptz, timestamptz
    ),

    public.admin_reschedule_appointment(
        uuid, uuid
    ),

    public.admin_set_appointment_status(
        uuid, text
    ),

    public.admin_set_slot_blocked(
        uuid, boolean, text
    ),

    public.book_appointment(uuid),

    public.client_list_appointments(),

    public.get_available_slots(uuid)

from service_role;

-- 3. Garantir que as funcoes do worker
-- permanecam inacessiveis aos usuarios comuns.

revoke all privileges
on function
    public.worker_claim_due_reminder(),

    public.worker_get_reminder(
        uuid, uuid
    ),

    public.worker_finish_reminder(
        uuid, uuid, text, text
    )

from public, anon, authenticated;

-- 4. Conceder exclusivamente as funcoes
-- necessarias ao worker.

grant execute
on function
    public.worker_claim_due_reminder(),

    public.worker_get_reminder(
        uuid, uuid
    ),

    public.worker_finish_reminder(
        uuid, uuid, text, text
    )

to service_role;