
create function public.admin_set_appointment_status(
    p_appointment_id uuid,
    p_new_status text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_actor_id uuid;
    v_old_status text;
    v_slot_id uuid;
    v_current_slot_id uuid;
    v_starts_at timestamptz;
    v_ends_at timestamptz;
    v_now timestamptz;
begin

    v_actor_id := agendaflow_private.require_admin();

    -- Validar o novo status.

    if p_new_status is null
       or p_new_status not in (
           'scheduled',
           'confirmed',
           'completed',
           'cancelled',
           'no_show'
       )
    then
        raise exception 'Status invalido';
    end if;

    -- Localizar o horário associado.

    select a.slot_id
    into v_slot_id
    from public.appointments a
    where a.id = p_appointment_id;

    if not found then
        raise exception 'Agendamento inexistente';
    end if;

    -- Bloquear o horário durante a operação.

    select ts.starts_at, ts.ends_at
    into v_starts_at, v_ends_at
    from public.time_slots ts
    where ts.id = v_slot_id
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

    if v_current_slot_id <> v_slot_id then
        raise exception 'Agendamento alterado. Tente novamente';
    end if;

    if v_old_status = p_new_status then
        return false;
    end if;

    -- Validar transições permitidas.

    if not (
        (
            v_old_status = 'scheduled'
            and p_new_status in (
                'confirmed',
                'completed',
                'cancelled',
                'no_show'
            )
        )
        or
        (
            v_old_status = 'confirmed'
            and p_new_status in (
                'completed',
                'cancelled',
                'no_show'
            )
        )
    ) then
        raise exception 'Transicao de status invalida';
    end if;

    v_now := clock_timestamp();

    -- Validar os horários do atendimento.

    if p_new_status = 'confirmed'
       and v_now >= v_ends_at
    then
        raise exception 'Horario ja encerrado';
    end if;

    if p_new_status = 'completed'
       and v_now < v_starts_at
    then
        raise exception 'Atendimento ainda nao iniciado';
    end if;

    if p_new_status = 'no_show'
       and v_now < v_ends_at
    then
        raise exception 'Horario ainda nao encerrado';
    end if;

    -- Atualizar o agendamento.

    update public.appointments
    set status = p_new_status
    where id = p_appointment_id;

    -- Cancelar lembretes pendentes de
    -- agendamentos finalizados.

    if p_new_status in (
        'completed',
        'cancelled',
        'no_show'
    ) then

        update public.reminders
        set
            status = 'cancelled',
            processed_at = v_now
        where appointment_id = p_appointment_id
          and status = 'pending';

    end if;

    -- Registrar a auditoria.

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
        'status_changed',
        jsonb_build_object(
            'previous_status', v_old_status,
            'new_status', p_new_status
        )
    );

    return true;

end;
$$;

revoke all on function
    public.admin_set_appointment_status(uuid, text)
from public, anon, authenticated;

grant execute on function
    public.admin_set_appointment_status(uuid, text)
to authenticated;
