
-- AgendaFlow: initial database schema

create schema if not exists agendaflow_private;

revoke all on schema agendaflow_private
from public, anon, authenticated;

-- 1. Perfis de usuários

create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null default 'Usuario demo',
    role text not null default 'client'
        check (role in ('client', 'admin')),
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. Serviços

create table public.services (
    id uuid primary key default gen_random_uuid(),
    name text not null unique,
    description text,
    duration_minutes integer not null
        check (duration_minutes between 5 and 480),
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 3. Horários

create table public.time_slots (
    id uuid primary key default gen_random_uuid(),
    service_id uuid not null
        references public.services(id),
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    is_blocked boolean not null default false,
    block_reason text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint valid_slot_period
        check (ends_at > starts_at),

    constraint unique_service_slot
        unique (service_id, starts_at),

    constraint valid_block_reason
        check (
            (not is_blocked and block_reason is null)
            or
            (is_blocked and nullif(btrim(block_reason), '') is not null)
        )
);

-- 4. Agendamentos

create table public.appointments (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null
        references public.profiles(id) on delete cascade,
    slot_id uuid not null
        references public.time_slots(id),
    status text not null default 'scheduled'
        check (status in (
            'scheduled',
            'confirmed',
            'completed',
            'cancelled',
            'no_show'
        )),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Impede dois agendamentos não cancelados
-- para o mesmo horário.

create unique index unique_occupied_slot
on public.appointments (slot_id)
where status <> 'cancelled';

create index appointments_user_idx
on public.appointments (user_id, created_at desc);

-- 5. Lembretes

create table public.reminders (
    id uuid primary key default gen_random_uuid(),
    appointment_id uuid not null
        references public.appointments(id) on delete cascade,
    scheduled_for timestamptz not null,
    status text not null default 'pending'
        check (status in (
            'pending',
            'simulated',
            'failed',
            'cancelled'
        )),
    processed_at timestamptz,
    created_at timestamptz not null default now(),

    unique (appointment_id, scheduled_for)
);

create index pending_reminders_idx
on public.reminders (scheduled_for)
where status = 'pending';

-- 6. Logs de auditoria

create table public.audit_logs (
    id uuid primary key default gen_random_uuid(),
    actor_id uuid references auth.users(id)
        on delete set null,
    entity_type text not null,
    entity_id uuid not null,
    action text not null,
    details jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);

-- 7. Criação automática do perfil

create function agendaflow_private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id)
    values (new.id);

    return new;
end;
$$;

revoke all on function agendaflow_private.handle_new_user()
from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function agendaflow_private.handle_new_user();

-- 8. Atualização automática dos timestamps

create function agendaflow_private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger profiles_updated_at
before update on public.profiles
for each row execute function agendaflow_private.set_updated_at();

create trigger services_updated_at
before update on public.services
for each row execute function agendaflow_private.set_updated_at();

create trigger time_slots_updated_at
before update on public.time_slots
for each row execute function agendaflow_private.set_updated_at();

create trigger appointments_updated_at
before update on public.appointments
for each row execute function agendaflow_private.set_updated_at();

-- 9. Segurança: habilitar RLS

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.time_slots enable row level security;
alter table public.appointments enable row level security;
alter table public.reminders enable row level security;
alter table public.audit_logs enable row level security;

-- Remover permissões amplas dos usuários da aplicação.

revoke all on table
    public.profiles,
    public.services,
    public.time_slots,
    public.appointments,
    public.reminders,
    public.audit_logs
from public, anon, authenticated;

-- Permissões mínimas de leitura.

grant select on public.services to anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.appointments to authenticated;

create policy "Read active services"
on public.services
for select
to anon, authenticated
using (active = true);

create policy "Read own profile"
on public.profiles
for select
to authenticated
using (id = (select auth.uid()));

create policy "Read own appointments"
on public.appointments
for select
to authenticated
using (user_id = (select auth.uid()));
