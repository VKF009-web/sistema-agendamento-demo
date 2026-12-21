create or replace function public.client_list_appointments()
returns table (
    appointment_id uuid,
    slot_id uuid,
    service_name text,
    starts_at timestamptz,
    ends_at timestamptz,
    status text,
    created_at timestamptz
)
language plpgsql
stable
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

    if not exists (
        select 1
        from public.profiles p
        where p.id = v_user_id
          and p.role = 'client'
          and p.active = true
    ) then
        raise exception 'Acesso nao autorizado'
            using errcode = '42501';
    end if;

    return query
    select
        a.id,
        a.slot_id,
        s.name::text,
        ts.starts_at,
        ts.ends_at,
        a.status::text,
        a.created_at
    from public.appointments a
    join public.time_slots ts
        on ts.id = a.slot_id
    join public.services s
        on s.id = ts.service_id
    where a.user_id = v_user_id
    order by ts.starts_at desc, a.id;

end;
$$;

revoke all
on function public.client_list_appointments()
from public, anon, authenticated;

grant execute
on function public.client_list_appointments()
to authenticated;