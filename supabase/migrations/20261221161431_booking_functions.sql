
-- AgendaFlow: booking operations

-- 1. Consultar horários disponíveis

create function public.get_available_slots(
    p_service_id uuid
)
returns table (
    id uuid,
    service_id uuid,
    starts_at timestamptz,
    ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
    select
        ts.id,
        ts.service_id,
        ts.starts_at,
        ts.ends_at
    from public.time_slots ts
    join public.services s
        on s.id = ts.service_id
    where ts.service_id = p_service_id
      and s.active = true
      and ts.is_blocked = false
      and ts.starts_at > now()
      and not exists (
          select 1
          from public.appointments a
          where a.slot_id = ts.id
            and a.status <> 'cancelled'
      )
    order by ts.starts_at
    limit 200;
$$;

revoke all on function public.get_available_slots(uuid)
from public, anon, authenticated;

grant execute on function public.get_available_slots(uuid)
to anon, authenticated;

-- 2. Realizar agendamento

create function public.book_appointment(
    p_slot_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_appointment_id uuid;
    v_starts_at timestamptz;
    v_blocked boolean;
    v_service_active boolean;
begin

    -- Exigir usuário autenticado.

    if v_user_id is null then
        raise exception 'Autenticacao obrigatoria'
            using errcode = '42501';
    end if;

    -- Verificar se o perfil está ativo.

    perform 1
    from public.profiles p
    where p.id = v_user_id
      and p.active = true
    for share;

    if not found then
        raise exception 'Perfil inexistente ou inativo'
            using errcode = '42501';
    end if;

    -- Bloquear o horário durante a operação.

    select
        ts.starts_at,
        ts.is_blocked,
        s.active
    into
        v_starts_at,
        v_blocked,
        v_service_active
    from public.time_slots ts
    join public.services s
        on s.id = ts.service_id
    where ts.id = p_slot_id
    for update of ts
    for share of s;

    if not found then
        raise exception 'Horario inexistente';
    end if;

    if v_blocked then
        raise exception 'Horario bloqueado';
    end if;

    if not v_service_active then
        raise exception 'Servico indisponivel';
    end if;

    if v_starts_at <= clock_timestamp() then
        raise exception 'Horario expirado';
    end if;

    -- Impedir reservas duplicadas.

    if exists (
        select 1
        from public.appointments a
        where a.slot_id = p_slot_id
          and a.status <> 'cancelled'
    ) then
        raise exception 'Horario ja reservado';
    end if;

    -- Registrar o agendamento.

    insert into public.appointments (
        user_id,
        slot_id,
        status
    )
    values (
        v_user_id,
        p_slot_id,
        'scheduled'
    )
    returning id into v_appointment_id;

    -- Programar lembrete demonstrativo.

    insert into public.reminders (
        appointment_id,
        scheduled_for
    )
    values (
        v_appointment_id,
        greatest(
            clock_timestamp(),
            v_starts_at - interval '24 hours'
        )
    );

    -- Registrar a operação na auditoria.

    insert into public.audit_logs (
        actor_id,
        entity_type,
        entity_id,
        action,
        details
    )
    values (
        v_user_id,
        'appointment',
        v_appointment_id,
        'created',
        jsonb_build_object(
            'slot_id', p_slot_id
        )
    );

    return v_appointment_id;

end;
$$;

revoke all on function public.book_appointment(uuid)
from public, anon, authenticated;

grant execute on function public.book_appointment(uuid)
to authenticated;
