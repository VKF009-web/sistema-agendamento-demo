
-- AgendaFlow: dados demonstrativos

insert into public.services (
    id,
    name,
    description,
    duration_minutes
)
values
(
    '10000000-0000-4000-8000-000000000001',
    'Suporte Tecnico',
    'Atendimento para duvidas e problemas tecnicos.',
    30
),
(
    '10000000-0000-4000-8000-000000000002',
    'Consultoria de Tecnologia',
    'Orientacao sobre solucoes digitais e tecnologia.',
    60
),
(
    '10000000-0000-4000-8000-000000000003',
    'Atendimento Administrativo',
    'Atendimento para solicitacoes administrativas.',
    30
)
on conflict (id) do nothing;

-- Gerar horários para os próximos cinco dias.

insert into public.time_slots (
    service_id,
    starts_at,
    ends_at
)
select
    s.id,
    horarios.inicio,
    horarios.inicio
        + make_interval(mins => s.duration_minutes)
from public.services s

cross join generate_series(1, 5) as dias(numero)

cross join (
    values
        (time '09:00'),
        (time '10:30'),
        (time '14:00'),
        (time '15:30')
) as horas(horario)

cross join lateral (
    select (
        (now() at time zone 'America/Sao_Paulo')::date
        + dias.numero
        + horas.horario
    ) at time zone 'America/Sao_Paulo' as inicio
) as horarios

where s.id in (
    '10000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000003'
)

on conflict (service_id, starts_at) do nothing;
