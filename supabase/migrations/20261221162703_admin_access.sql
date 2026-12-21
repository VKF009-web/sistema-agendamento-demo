
-- AgendaFlow: administrative access

-- Validar a identidade e o papel administrativo.

create function agendaflow_private.require_admin()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
begin

    if v_user_id is null then
        raise exception 'Autenticacao obrigatoria'
            using errcode = '42501';
    end if;

    perform 1
    from public.profiles p
    where p.id = v_user_id
      and p.role = 'admin'
      and p.active = true
    for share;

    if not found then
        raise exception 'Acesso administrativo negado'
            using errcode = '42501';
    end if;

    return v_user_id;

end;
$$;

revoke all on function agendaflow_private.require_admin()
from public, anon, authenticated;

-- Listar todos os agendamentos dentro de um período.

create function public.admin_list_appointments(
    p_from timestamptz,
    p_to timestamptz
)
returns table (
    appointment_id uuid,
    slot_id uuid,
    service_name text,
    client_name text,
    starts_at timestamptz,
    ends_at timestamptz,
    status text,
    created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin

    perform agendaflow_private.require_admin();

    if p_from is null
       or p_to is null
       or not isfinite(p_from)
       or not isfinite(p_to)
       or p_to <= p_from
       or p_to > p_from + interval '93 days'
    then
        raise exception 'Periodo invalido';
    end if;

    return query
    select
        a.id,
        ts.id,
        s.name,
        p.display_name,
        ts.starts_at,
        ts.ends_at,
        a.status,
        a.created_at
    from public.appointments a
    join public.time_slots ts on ts.id = a.slot_id
    join public.services s on s.id = ts.service_id
    join public.profiles p on p.id = a.user_id
    where ts.starts_at >= p_from
      and ts.starts_at < p_to
    order by ts.starts_at, a.id
    limit 1000;

end;
$$;

-- Listar horários administrativos.

create function public.admin_list_slots(
    p_from timestamptz,
    p_to timestamptz
)
returns table (
    slot_id uuid,
    service_id uuid,
    service_name text,
    starts_at timestamptz,
    ends_at timestamptz,
    is_blocked boolean,
    block_reason text,
    occupied boolean
)
language plpgsql
security definer
set search_path = ''
as $$
begin

    perform agendaflow_private.require_admin();

    if p_from is null
       or p_to is null
       or not isfinite(p_from)
       or not isfinite(p_to)
       or p_to <= p_from
       or p_to > p_from + interval '93 days'
    then
        raise exception 'Periodo invalido';
    end if;

    return query
    select
        ts.id,
        s.id,
        s.name,
        ts.starts_at,
        ts.ends_at,
        ts.is_blocked,
        ts.block_reason,
        exists (
            select 1
            from public.appointments a
            where a.slot_id = ts.id
              and a.status <> 'cancelled'
        )
    from public.time_slots ts
    join public.services s on s.id = ts.service_id
    where ts.starts_at >= p_from
      and ts.starts_at < p_to
    order by ts.starts_at, ts.id
    limit 1000;

end;
$$;

-- Restringir execução das funções RPC.

revoke all on function
    public.admin_list_appointments(timestamptz, timestamptz),
    public.admin_list_slots(timestamptz, timestamptz)
from public, anon, authenticated;

grant execute on function
    public.admin_list_appointments(timestamptz, timestamptz),
    public.admin_list_slots(timestamptz, timestamptz)
to authenticated;
