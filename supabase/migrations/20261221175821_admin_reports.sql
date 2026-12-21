create or replace function public.admin_get_report(
    p_from date,
    p_to date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_from timestamptz;
    v_to timestamptz;
    v_result jsonb;
begin

    perform agendaflow_private.require_admin();

    if p_from is null
       or p_to is null
       or not isfinite(p_from)
       or not isfinite(p_to)
    then
        raise exception 'Periodo invalido';
    end if;

    if p_to < p_from then
        raise exception 'Periodo invalido';
    end if;

    if p_to - p_from > 30 then
        raise exception 'O periodo maximo permitido e de 31 dias';
    end if;

    v_from :=
        p_from::timestamp
        at time zone 'America/Sao_Paulo';

    v_to :=
        (p_to + 1)::timestamp
        at time zone 'America/Sao_Paulo';

    with period_slots as (

        select
            ts.id,
            ts.service_id,
            ts.starts_at,
            ts.is_blocked
        from public.time_slots ts
        where ts.starts_at >= v_from
          and ts.starts_at < v_to

    ),

    period_appointments as (

        select
            a.id,
            a.slot_id,
            a.status,
            ps.service_id,
            ps.starts_at
        from public.appointments a
        inner join period_slots ps
            on ps.id = a.slot_id

    ),

    appointment_summary as (

        select jsonb_build_object(
            'total', count(*),
            'scheduled', count(*) filter (
                where status = 'scheduled'
            ),
            'confirmed', count(*) filter (
                where status = 'confirmed'
            ),
            'completed', count(*) filter (
                where status = 'completed'
            ),
            'cancelled', count(*) filter (
                where status = 'cancelled'
            ),
            'no_show', count(*) filter (
                where status = 'no_show'
            )
        ) as value
        from period_appointments

    ),

    slot_summary as (

        select jsonb_build_object(
            'total', count(*),
            'blocked', count(*) filter (
                where ps.is_blocked
            ),
            'usable', count(*) filter (
                where not ps.is_blocked
            ),
            'occupied', count(*) filter (
                where not ps.is_blocked
                  and exists (
                      select 1
                      from period_appointments pa
                      where pa.slot_id = ps.id
                        and pa.status <> 'cancelled'
                  )
            )
        ) as value
        from period_slots ps

    ),

    service_summary as (

        select
            s.id as service_id,
            s.name as service_name,
            count(*) as total,
            count(*) filter (
                where pa.status = 'scheduled'
            ) as scheduled,
            count(*) filter (
                where pa.status = 'confirmed'
            ) as confirmed,
            count(*) filter (
                where pa.status = 'completed'
            ) as completed,
            count(*) filter (
                where pa.status = 'cancelled'
            ) as cancelled,
            count(*) filter (
                where pa.status = 'no_show'
            ) as no_show
        from period_appointments pa
        inner join public.services s
            on s.id = pa.service_id
        group by s.id, s.name

    ),

    calendar_days as (

        select
            p_from + g.day_number as day
        from generate_series(
            0,
            p_to - p_from
        ) as g(day_number)

    ),

    daily_summary as (

        select
            cd.day,
            count(pa.id) as total,
            count(pa.id) filter (
                where pa.status = 'completed'
            ) as completed,
            count(pa.id) filter (
                where pa.status = 'no_show'
            ) as no_show
        from calendar_days cd
        left join period_appointments pa
            on (
                pa.starts_at
                at time zone 'America/Sao_Paulo'
            )::date = cd.day
        group by cd.day

    )

    select jsonb_build_object(

        'appointments',
        (
            select value
            from appointment_summary
        ),

        'slots',
        (
            select value
            from slot_summary
        ),

        'by_service',
        (
            select coalesce(
                jsonb_agg(
                    to_jsonb(ss)
                    order by ss.total desc, ss.service_name
                ),
                '[]'::jsonb
            )
            from service_summary ss
        ),

        'by_day',
        (
            select coalesce(
                jsonb_agg(
                    to_jsonb(ds)
                    order by ds.day
                ),
                '[]'::jsonb
            )
            from daily_summary ds
        )

    )
    into v_result;

    return v_result;

end;
$function$;

revoke all on function public.admin_get_report(date, date)
from public, anon, authenticated;

grant execute on function public.admin_get_report(date, date)
to authenticated;