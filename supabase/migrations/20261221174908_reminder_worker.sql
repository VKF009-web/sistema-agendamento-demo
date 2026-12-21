-- =====================================================
-- AGENDAFLOW — PROCESSAMENTO DE LEMBRETES
-- =====================================================

-- 1. METADADOS DE PROCESSAMENTO

alter table public.reminders
    add column attempt_count integer not null default 0,
    add column next_attempt_at timestamptz,
    add column last_error text,
    add column claim_token uuid,
    add column claimed_at timestamptz;

alter table public.reminders
    add constraint reminders_attempt_count_check
        check (attempt_count between 0 and 3),

    add constraint reminders_claim_check
        check (
            (claim_token is null) =
            (claimed_at is null)
        );

-- 2. LIMPEZA DOS METADADOS AO ALTERAR STATUS

create or replace function
    agendaflow_private.clean_reminder_claim()
returns trigger
language plpgsql
set search_path = ''
as $$
begin

    if new.status <> 'pending' then

        new.claim_token := null;
        new.claimed_at := null;
        new.next_attempt_at := null;

    elsif old.status <> 'pending'
          and new.status = 'pending'
    then

        new.claim_token := null;
        new.claimed_at := null;
        new.attempt_count := 0;
        new.next_attempt_at := null;
        new.last_error := null;
        new.processed_at := null;

    end if;

    return new;

end;
$$;

create trigger reminders_clean_claim
before update of status
on public.reminders
for each row
execute function
    agendaflow_private.clean_reminder_claim();

revoke all
on function agendaflow_private.clean_reminder_claim()
from public, anon, authenticated;

-- 3. RESERVAR UM LEMBRETE PARA PROCESSAMENTO

create or replace function
    public.worker_claim_due_reminder()
returns table (
    reminder_id uuid,
    claim_token uuid,
    attempt_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_now timestamptz := clock_timestamp();
begin

    -- Reservas expiradas precisam de revisão.
    -- Não reenviar automaticamente quando o
    -- resultado da tentativa anterior é desconhecido.

    with expired as (
        update public.reminders r
        set
            status = 'failed',
            processed_at = v_now,
            last_error =
                'Processamento interrompido. Verificar entrega anterior.'
        where r.status = 'pending'
          and r.claim_token is not null
          and r.claimed_at <=
              v_now - interval '5 minutes'
        returning r.id
    )
    insert into public.audit_logs (
        actor_id,
        entity_type,
        entity_id,
        action,
        details
    )
    select
        null,
        'reminder',
        e.id,
        'failed',
        jsonb_build_object(
            'reason', 'claim_expired'
        )
    from expired e;

    -- Cancelar lembretes de atendimentos encerrados
    -- ou que não estão mais ativos.

    with expired_appointments as (
        update public.reminders r
        set
            status = 'cancelled',
            processed_at = v_now
        where r.status = 'pending'
          and r.claim_token is null
          and exists (
              select 1
              from public.appointments a
              join public.time_slots ts
                  on ts.id = a.slot_id
              where a.id = r.appointment_id
                and (
                    a.status not in (
                        'scheduled',
                        'confirmed'
                    )
                    or ts.starts_at <= v_now
                )
          )
        returning r.id
    )
    insert into public.audit_logs (
        actor_id,
        entity_type,
        entity_id,
        action,
        details
    )
    select
        null,
        'reminder',
        e.id,
        'cancelled',
        jsonb_build_object(
            'reason', 'appointment_inactive_or_started'
        )
    from expired_appointments e;

    -- Selecionar exclusivamente um lembrete elegível.

    return query

    with candidate as (
        select r.id
        from public.reminders r
        join public.appointments a
            on a.id = r.appointment_id
        join public.time_slots ts
            on ts.id = a.slot_id
        where r.status = 'pending'
          and r.claim_token is null
          and r.scheduled_for <= v_now
          and r.attempt_count < 3
          and (
              r.next_attempt_at is null
              or r.next_attempt_at <= v_now
          )
          and a.status in (
              'scheduled',
              'confirmed'
          )
          and ts.starts_at > v_now
        order by
            r.scheduled_for,
            r.id
        limit 1
        for update of r skip locked
    )
    update public.reminders r
    set
        claim_token = gen_random_uuid(),
        claimed_at = v_now,
        attempt_count = r.attempt_count + 1
    from candidate c
    where r.id = c.id
    returning
        r.id,
        r.claim_token,
        r.attempt_count;

end;
$$;

-- 4. CONSULTAR OS DADOS ANTES DO ENVIO

create or replace function
    public.worker_get_reminder(
        p_reminder_id uuid,
        p_claim_token uuid
    )
returns table (
    reminder_id uuid,
    appointment_id uuid,
    client_name text,
    client_email text,
    service_name text,
    starts_at timestamptz,
    ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$

    select
        r.id,
        a.id,
        p.display_name::text,
        u.email::text,
        s.name::text,
        ts.starts_at,
        ts.ends_at

    from public.reminders r

    join public.appointments a
        on a.id = r.appointment_id

    join public.profiles p
        on p.id = a.user_id

    join auth.users u
        on u.id = a.user_id

    join public.time_slots ts
        on ts.id = a.slot_id

    join public.services s
        on s.id = ts.service_id

    where r.id = p_reminder_id
      and r.claim_token = p_claim_token
      and r.status = 'pending'
      and r.claimed_at >
          now() - interval '5 minutes'

      and a.status in (
          'scheduled',
          'confirmed'
      )

      and ts.starts_at > now()
      and p.active = true
      and p.role = 'client'
      and u.email is not null
      and u.email <> '';

$$;

-- 5. FINALIZAR O PROCESSAMENTO

create or replace function
    public.worker_finish_reminder(
        p_reminder_id uuid,
        p_claim_token uuid,
        p_outcome text,
        p_error text default null
    )
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_now timestamptz := clock_timestamp();
    v_status text;
    v_attempt_count integer;
begin

    if p_outcome is null
       or p_outcome not in (
           'simulated',
           'failed',
           'retry',
           'cancelled'
       )
    then
        raise exception 'Resultado invalido';
    end if;

    if p_claim_token is null then
        raise exception 'Token invalido';
    end if;

    update public.reminders r
    set

        status = case

            when p_outcome = 'retry'
                 and r.attempt_count < 3
                then 'pending'

            when p_outcome = 'retry'
                then 'failed'

            else p_outcome

        end,

        processed_at = case

            when p_outcome = 'retry'
                 and r.attempt_count < 3
                then null

            else v_now

        end,

        next_attempt_at = case

            when p_outcome = 'retry'
                 and r.attempt_count < 3

                then v_now
                    + make_interval(
                        mins => r.attempt_count
                    )

            else null

        end,

        last_error = case

            when p_outcome = 'simulated'
                then null

            else left(p_error, 500)

        end,

        claim_token = null,
        claimed_at = null

    where r.id = p_reminder_id
      and r.claim_token = p_claim_token
      and r.status = 'pending'

    returning
        r.status,
        r.attempt_count

    into
        v_status,
        v_attempt_count;

    if not found then
        return false;
    end if;

    insert into public.audit_logs (
        actor_id,
        entity_type,
        entity_id,
        action,
        details
    )
    values (
        null,
        'reminder',
        p_reminder_id,

        case
            when v_status = 'pending'
                then 'retry_scheduled'
            else v_status
        end,

        jsonb_build_object(
            'status', v_status,
            'attempt_count', v_attempt_count,
            'channel', 'mailpit'
        )
    );

    return true;

end;
$$;

-- 6. ÍNDICE DE PROCESSAMENTO

create index reminders_worker_pending_idx
on public.reminders (
    scheduled_for,
    next_attempt_at
)
where status = 'pending'
  and claim_token is null;

-- 7. PROTEGER AS FUNÇÕES DO WORKER

revoke all
on function public.worker_claim_due_reminder()
from public, anon, authenticated;

revoke all
on function public.worker_get_reminder(
    uuid,
    uuid
)
from public, anon, authenticated;

revoke all
on function public.worker_finish_reminder(
    uuid,
    uuid,
    text,
    text
)
from public, anon, authenticated;

grant execute
on function public.worker_claim_due_reminder()
to service_role;

grant execute
on function public.worker_get_reminder(
    uuid,
    uuid
)
to service_role;

grant execute
on function public.worker_finish_reminder(
    uuid,
    uuid,
    text,
    text
)
to service_role;