
create function public.admin_reschedule_appointment(
    p_appointment_id uuid,
    p_new_slot_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_actor_id uuid;
    v_old_slot_id uuid;
    v_current_slot_id uuid;
    v_old_service_id uuid;
    v_new_service_id uuid;
    v_old_status text;
    v_old_start timestamptz;
    v_new_start timestamptz;
    v_new_blocked boolean;
    v_now timestamptz;

    v_block_reason text :=
        'Aguardando liberacao manual apos remarcacao';
begin

    v_actor_id := agendaflow_private.require_admin();

    if p_new_slot_id is null then
        raise exception 'Novo horario invalido';
    end if;

    select a.slot_id
    into v_old_slot_id
    from public.appointments a
    where a.id = p_appointment_id;

    if not found then
        raise exception 'Agendamento inexistente';
    end if;

    -- Bloquear os dois horários em ordem consistente.

    perform ts.id
    from public.time_slots ts
    where ts.id in (v_old_slot_id, p_new_slot_id)
    order by ts.id
    for update;

    -- Bloquear o agendamento.

    select a.status, a.slot_id
    into v_old_status, v_current_slot_id
    from public.appointments a
    where a.id = p_appointment_id
    for update;

    if not found then
        raise exception 'Agendamento inexistente';
    end if;

    if v_current_slot_id <> v_old_slot_id then
        raise exception 'Agendamento alterado. Tente novamente';
    end if;

    if v_old_status not in ('scheduled', 'confirmed') then
        raise exception 'Agendamento nao pode ser remarcado';
    end if;

    if v_old_slot_id = p_new_slot_id then
        return false;
    end if;

    -- Consultar horário antigo.

    select service_id, starts_at
    into v_old_service_id, v_old_start
    from public.time_slots
    where id = v_old_slot_id;

    -- Consultar novo horário.

    select service_id, starts_at, is_blocked
    into v_new_service_id, v_new_start, v_new_blocked
    from public.time_slots
    where id = p_new_slot_id;

    if not found then
        raise exception 'Novo horario inexistente';
    end if;

    if v_old_service_id <> v_new_service_id then
        raise exception 'Os horarios devem pertencer ao mesmo servico';
    end if;

    perform 1
    from public.services s
    where s.id = v_new_service_id
      and s.active = true
    for share;

    if not found then
        raise exception 'Servico indisponivel';
    end if;

    v_now := clock_timestamp();

    if v_old_start <= v_now then
        raise exception 'Atendimento original ja iniciado';
    end if;

    if v_new_start <= v_now then
        raise exception 'Novo horario expirado';
    end if;

    if v_new_blocked then
        raise exception 'Novo horario bloqueado';
    end if;

    if exists (
        select 1
        from public.appointments a
        where a.slot_id = p_new_slot_id
          and a.status <> 'cancelled'
    ) then
        raise exception 'Novo horario ja reservado';
    end if;

    -- Transferir o agendamento.

    update public.appointments
    set
        slot_id = p_new_slot_id,
        status = 'scheduled'
    where id = p_appointment_id;

    -- Manter horário antigo bloqueado.

    update public.time_slots
    set
        is_blocked = true,
        block_reason = v_block_reason
    where id = v_old_slot_id;

    -- Cancelar lembrete anterior.

    update public.reminders
    set
        status = 'cancelled',
        processed_at = v_now
    where appointment_id = p_appointment_id
      and status = 'pending';

    -- Programar novo lembrete.

    insert into public.reminders (
        appointment_id,
        scheduled_for,
        status
    )
    values (
        p_appointment_id,
        greatest(
            v_now,
            v_new_start - interval '24 hours'
        ),
        'pending'
    )
    on conflict (appointment_id, scheduled_for)
    do update set
        status = 'pending',
        processed_at = null;

    -- Registrar remarcação.

    insert into public.audit_logs (
        actor_id,
        entity_type,
        entity_id,
        action,
        details
    )
    values (
        v_actor_id,
        'appointment',
        p_appointment_id,
        'rescheduled',
        jsonb_build_object(
            'old_slot_id', v_old_slot_id,
            'new_slot_id', p_new_slot_id,
            'previous_status', v_old_status,
            'new_status', 'scheduled'
        )
    ),
    (
        v_actor_id,
        'time_slot',
        v_old_slot_id,
        'blocked',
        jsonb_build_object(
            'new_reason', v_block_reason
        )
    );

    return true;

end;
$$;

revoke all on function
    public.admin_reschedule_appointment(uuid, uuid)
from public, anon, authenticated;

grant execute on function
    public.admin_reschedule_appointment(uuid, uuid)
to authenticated;
