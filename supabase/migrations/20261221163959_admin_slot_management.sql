
create function public.admin_set_slot_blocked(
    p_slot_id uuid,
    p_blocked boolean,
    p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_actor_id uuid;
    v_old_blocked boolean;
    v_old_reason text;
    v_reason text;
    v_starts_at timestamptz;
begin

    v_actor_id := agendaflow_private.require_admin();

    if p_blocked is null then
        raise exception 'Estado de bloqueio invalido';
    end if;

    -- Validar o motivo.

    v_reason := case
        when p_blocked then nullif(btrim(p_reason), '')
        else null
    end;

    if p_blocked and (
        v_reason is null
        or char_length(v_reason) > 120
    ) then
        raise exception 'Informe um motivo de ate 120 caracteres';
    end if;

    -- Bloquear a linha durante a operação.

    select
        ts.is_blocked,
        ts.block_reason,
        ts.starts_at
    into
        v_old_blocked,
        v_old_reason,
        v_starts_at
    from public.time_slots ts
    where ts.id = p_slot_id
    for update;

    if not found then
        raise exception 'Horario inexistente';
    end if;

    if v_starts_at <= clock_timestamp() then
        raise exception 'Horario expirado';
    end if;

    -- Impedir bloqueio de horário reservado.

    if p_blocked and exists (
        select 1
        from public.appointments a
        where a.slot_id = p_slot_id
          and a.status <> 'cancelled'
    ) then
        raise exception 'Horario possui agendamento';
    end if;

    -- Evitar alterações e auditorias desnecessárias.

    if v_old_blocked = p_blocked
       and v_old_reason is not distinct from v_reason
    then
        return false;
    end if;

    -- Atualizar o horário.

    update public.time_slots
    set
        is_blocked = p_blocked,
        block_reason = v_reason
    where id = p_slot_id;

    -- Registrar auditoria.

    insert into public.audit_logs (
        actor_id,
        entity_type,
        entity_id,
        action,
        details
    )
    values (
        v_actor_id,
        'time_slot',
        p_slot_id,
        case
            when p_blocked then 'blocked'
            else 'unblocked'
        end,
        jsonb_build_object(
            'previous_blocked', v_old_blocked,
            'previous_reason', v_old_reason,
            'new_blocked', p_blocked,
            'new_reason', v_reason
        )
    );

    return true;

end;
$$;

revoke all on function
    public.admin_set_slot_blocked(uuid, boolean, text)
from public, anon, authenticated;

grant execute on function
    public.admin_set_slot_blocked(uuid, boolean, text)
to authenticated;
