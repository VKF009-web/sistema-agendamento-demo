create or replace function
    public.admin_list_reminders(
        p_from timestamptz,
        p_to timestamptz
    )
returns table (
    reminder_id uuid,
    appointment_id uuid,
    client_name text,
    service_name text,
    appointment_status text,
    starts_at timestamptz,
    scheduled_for timestamptz,
    status text,
    attempt_count integer,
    next_attempt_at timestamptz,
    claimed_at timestamptz,
    processed_at timestamptz,
    last_error text
)
language plpgsql
security definer
set search_path = ''
as $$
begin

    perform agendaflow_private.require_admin();

    if p_from is null
       or p_to is null
       or p_to <= p_from
       or p_to - p_from > interval '31 days'
    then
        raise exception 'Periodo invalido';
    end if;

    return query

    select
        r.id,
        a.id,
        p.display_name::text,
        s.name::text,
        a.status::text,
        ts.starts_at,
        r.scheduled_for,
        r.status::text,
        r.attempt_count,
        r.next_attempt_at,
        r.claimed_at,
        r.processed_at,
        r.last_error

    from public.reminders r

    join public.appointments a
        on a.id = r.appointment_id

    join public.time_slots ts
        on ts.id = a.slot_id

    join public.services s
        on s.id = ts.service_id

    left join public.profiles p
        on p.id = a.user_id

    where r.scheduled_for >= p_from
      and r.scheduled_for < p_to

    order by r.scheduled_for desc, r.id;

end;
$$;

revoke all
on function public.admin_list_reminders(
    timestamptz,
    timestamptz
)
from public, anon, authenticated;

grant execute
on function public.admin_list_reminders(
    timestamptz,
    timestamptz
)
to authenticated;