-- =====================================================
-- AgendaFlow - Security Hardening
-- Reforco de seguranca e menor privilegio
-- =====================================================

-- 1. Restringir a leitura direta de agendamentos
-- aos clientes ativos.

alter policy "Read own appointments"
on public.appointments
to authenticated
using (
    user_id = (select auth.uid())

    and exists (
        select 1
        from public.profiles p
        where p.id = (select auth.uid())
          and p.role = 'client'
          and p.active = true
    )
);

-- 2. Remover permissoes desnecessarias
-- da funcao interna de atualizacao de timestamps.

revoke all
on function agendaflow_private.set_updated_at()
from public, anon, authenticated, service_role;

-- 3. Revogar privilegios desnecessarios
-- do papel utilizado pelo worker.

revoke truncate, references, trigger
on table
    public.appointments,
    public.audit_logs,
    public.profiles,
    public.reminders,
    public.services,
    public.time_slots
from service_role;