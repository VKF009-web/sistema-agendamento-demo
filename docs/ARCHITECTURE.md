# Arquitetura do AgendaFlow

## Visão geral

O AgendaFlow utiliza uma arquitetura web baseada no Next.js App Router, com PostgreSQL e Supabase para persistência, autenticação e operações protegidas.

O processamento de lembretes é realizado por um worker independente da aplicação web.

## Diagrama

```mermaid
flowchart TD
    U[Cliente ou administrador] --> N[Aplicação Next.js]
    N --> A[Supabase Auth]
    N --> G[Validação de perfil e acesso]
    G --> R[RPCs e políticas RLS]
    R --> DB[(PostgreSQL)]
    W[Worker Node.js] --> WR[RPCs do worker]
    WR --> DB
    W --> M[Mailpit local]
    DB --> L[Registros de auditoria]
```

## Camadas

### Interface

Responsável pela apresentação dos serviços, agendamentos, horários, indicadores e relatórios.

Utiliza componentes React e Tailwind CSS, com suporte a diferentes tamanhos de tela.

### Aplicação

Responsável pelas rotas, renderização no servidor, autenticação, validação de perfis e conexão com as operações do banco.

### Banco de dados

Responsável pelas regras de negócio, restrições de integridade, controle de concorrência, permissões, funções RPC e armazenamento.

### Worker

Processo Node.js independente, responsável pelo consumo da fila de lembretes e pela simulação de entrega no Mailpit.

## Modelo de dados

```mermaid
erDiagram
    PROFILES ||--o{ APPOINTMENTS : possui
    SERVICES ||--o{ TIME_SLOTS : oferece
    TIME_SLOTS ||--o{ APPOINTMENTS : recebe
    APPOINTMENTS ||--o{ REMINDERS : gera
    PROFILES o|--o{ AUDIT_LOGS : realiza

    PROFILES {
        uuid id PK
        text display_name
        text role
        boolean active
    }

    SERVICES {
        uuid id PK
        text name
        integer duration_minutes
        boolean active
    }

    TIME_SLOTS {
        uuid id PK
        uuid service_id FK
        timestamptz starts_at
        timestamptz ends_at
        boolean is_blocked
        text block_reason
    }

    APPOINTMENTS {
        uuid id PK
        uuid user_id FK
        uuid slot_id FK
        text status
    }

    REMINDERS {
        uuid id PK
        uuid appointment_id FK
        timestamptz scheduled_for
        text status
        integer attempt_count
        uuid claim_token
        timestamptz claimed_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_id
        text entity_type
        uuid entity_id
        text action
        jsonb details
        timestamptz created_at
    }
```

O diagrama é uma representação simplificada das principais entidades e omite colunas auxiliares.

## Rotas principais

| Rota | Responsabilidade | Acesso |
| --- | --- | --- |
| `/` | Consulta pública de serviços | Público |
| `/login` | Autenticação | Público |
| `/conta` | Área do cliente | Cliente ativo |
| `/agendar` | Reserva de horários | Cliente ativo |
| `/admin` | Painel operacional | Administrador ativo |
| `/admin/lembretes` | Monitoramento de lembretes | Administrador ativo |
| `/admin/relatorios` | Relatórios gerenciais | Administrador ativo |

## Fluxo de agendamento

1. O cliente consulta serviços ativos.
2. A aplicação apresenta os horários disponíveis.
3. O cliente seleciona um horário.
4. A RPC valida identidade, perfil, serviço e disponibilidade.
5. O banco registra a reserva, o lembrete e a auditoria.
6. O agendamento é apresentado na área do cliente.

## Ciclo de vida dos atendimentos

```mermaid
stateDiagram-v2
    [*] --> scheduled
    scheduled --> confirmed
    scheduled --> completed
    scheduled --> cancelled
    scheduled --> no_show
    confirmed --> completed
    confirmed --> cancelled
    confirmed --> no_show
    confirmed --> scheduled: Remarcacao
    scheduled --> scheduled: Remarcacao
    completed --> [*]
    cancelled --> [*]
    no_show --> [*]
```

As transições dependem das validações temporais e de autorização executadas pelas RPCs.

Na remarcação, o horário anterior permanece bloqueado até sua liberação manual pela administração.

## Fluxo do worker

```mermaid
flowchart TD
    P[Lembrete pendente] --> C[Reserva exclusiva]
    C --> T[Token de claim]
    T --> V[Validação de elegibilidade]
    V -->|Elegível| E[Envio simulado ao Mailpit]
    V -->|Inelegível| X[Cancelamento ou tratamento de falha]
    E --> F[Finalização e auditoria]
    F -->|Sucesso| S[Simulated]
    F -->|Falha recuperável| R[Nova tentativa]
    F -->|Limite atingido| D[Failed]
```

O banco controla a concorrência por bloqueio de linha, tokens de reserva e limite de tentativas.

Claims expirados são encaminhados para revisão, evitando o reenvio automático quando o resultado anterior é desconhecido.

## Relatórios gerenciais

Os indicadores são agrupados pela data do atendimento.

- Comparecimento: atendimentos concluídos divididos pela soma de concluídos e faltas.
- Ocupação: horários ocupados divididos pelos horários não bloqueados.
- Distribuição diária de agendamentos.
- Desempenho por serviço.
- Distribuição por status.

Os cálculos são realizados no PostgreSQL e apresentados no painel administrativo.
