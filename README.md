# AgendaFlow

Sistema web de gerenciamento de agendamentos e atendimentos, desenvolvido como projeto demonstrativo de portfólio profissional.

O AgendaFlow reúne uma interface pública para consulta e reserva de horários, uma área do cliente, um painel administrativo e um worker para automação de lembretes.

O projeto foi desenvolvido com foco em segurança, integridade dos dados, organização da arquitetura e experiência do usuário.

## Funcionalidades

### Área pública e do cliente

- Consulta de serviços ativos.
- Visualização de horários disponíveis.
- Autenticação de usuários.
- Agendamento de atendimentos.
- Consulta dos próprios agendamentos.
- Interface responsiva.

### Área administrativa

- Dashboard com indicadores operacionais.
- Consulta de atendimentos por período.
- Controle de horários disponíveis e bloqueados.
- Confirmação, conclusão e cancelamento de atendimentos.
- Registro de faltas.
- Remarcação com liberação manual do horário anterior.
- Monitoramento de lembretes.
- Relatórios gerenciais.
- Navegação administrativa unificada.

### Automação

- Worker independente em Node.js.
- Reserva exclusiva de lembretes por token.
- Controle de concorrência.
- Até três tentativas de processamento.
- Registro de falhas e auditoria.
- Simulação de mensagens no Mailpit.

## Tecnologias

| Tecnologia | Aplicação |
| --- | --- |
| Next.js | Framework web e renderização no servidor |
| React | Componentes de interface |
| TypeScript | Tipagem estática |
| Tailwind CSS | Estilização e responsividade |
| Supabase Auth | Autenticação |
| PostgreSQL | Banco de dados e regras de negócio |
| Supabase RPC | Operações protegidas |
| Row Level Security | Controle de acesso aos registros |
| Node.js | Worker de processamento |
| Docker | Infraestrutura local |
| Mailpit | Simulação de entrega de e-mails |
| Git e GitHub | Controle de versão |

## Arquitetura

A aplicação utiliza o Next.js App Router, com autenticação integrada ao Supabase e regras de negócio centralizadas no PostgreSQL.

As operações sensíveis são executadas por funções RPC com validação de autorização. O worker utiliza exclusivamente três funções dedicadas ao processamento de lembretes.

Consulte a [documentação de arquitetura](docs/ARCHITECTURE.md).

## Executando localmente

### Requisitos

- Node.js 24, versão utilizada no ambiente de desenvolvimento.
- npm.
- Git.
- Docker Desktop ou runtime compatível.
- WSL 2, quando necessário no Windows.
- Supabase CLI.

### 1. Clonar o repositório

```bash
git clone https://github.com/VKF009-web/sistema-agendamento-demo.git
cd sistema-agendamento-demo
npm ci
```

### 2. Iniciar o Supabase local

Com o Docker em execução:

```bash
npx supabase start
```

Caso existam migrations ainda não aplicadas:

```bash
npx supabase migration up --local
```

O projeto possui migrations versionadas e dados demonstrativos em `supabase/seed.sql`.

Em um ambiente novo, verifique se os dados de seed foram carregados. Caso as tabelas estejam vazias, confira a configuração de seed e execute o arquivo somente no banco local de demonstração.

Não execute operações de reset em um banco que contenha dados que precisam ser preservados.

### 3. Configurar o ambiente

No PowerShell, para uma instalação nova:

```powershell
if (-not (Test-Path ".env.local")) {
    Copy-Item ".env.example" ".env.local"
}
```

Consulte as credenciais do Supabase local:

```bash
npx supabase status -o env
```

Preencha as variáveis no arquivo `.env.local`:

| Variável | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL da API do Supabase local |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Chave pública anon compatível com a stack local |

Nunca publique o arquivo `.env.local`.

A saída do comando de status também pode conter credenciais privilegiadas. Não compartilhe esses valores.

### 4. Executar a aplicação

```bash
npm run dev
```

| Serviço | Endereço local padrão do projeto |
| --- | --- |
| Aplicação | http://localhost:3000 |
| Supabase API | http://127.0.0.1:54321 |
| Supabase Studio | http://localhost:54323 |
| Mailpit | http://localhost:54324 |

### 5. Criar usuários demonstrativos

No Supabase Studio, acesse Authentication e crie dois usuários de teste:

- `admin.demo@example.com`
- `cliente.demo@example.com`

Utilize senhas definidas exclusivamente no ambiente local.

A criação de usuários é integrada à tabela de perfis. Para promover a conta administrativa demonstrativa, execute no SQL Editor local:

```sql
update public.profiles
set
    role = 'admin',
    active = true
where id = (
    select id
    from auth.users
    where email = 'admin.demo@example.com'
);
```

A conta de cliente deve permanecer com o papel `client`.

### 6. Executar o worker

Em um terminal separado, forneça a chave privilegiada local pela variável utilizada pelo worker:

```powershell
$env:SUPABASE_SERVICE_ROLE_KEY = [System.Net.NetworkCredential]::new(
    "",
    (Read-Host -AsSecureString "Chave privada local do worker")
).Password
```

Execução única:

```powershell
node --env-file=.env.local scripts/reminder-worker.mjs
```

Execução contínua:

```powershell
node --env-file=.env.local scripts/reminder-worker.mjs --watch
```

Após encerrar o worker, remova a variável do terminal:

```powershell
Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY -ErrorAction SilentlyContinue
```

As mensagens são simuladas no Mailpit. Utilize somente destinatários fictícios aceitos pelo worker.

## Segurança

A proteção é aplicada em diferentes camadas:

- Autenticação e controle de acesso por perfil.
- Verificação de usuários ativos.
- RLS nas seis tabelas do projeto.
- Privilégios explícitos de tabelas e funções.
- RPCs administrativas com validação interna.
- Isolamento de funções privadas.
- Restrição de acesso direto às tabelas pelo worker.
- Controle de concorrência e prevenção de reservas duplicadas.
- Registro de operações relevantes para auditoria.

Consulte [SECURITY.md](docs/SECURITY.md).

## Testes e qualidade

O projeto foi validado no ambiente local com testes funcionais, consultas de integridade, testes de autorização e verificações do código.

```bash
npx tsc --noEmit
npx eslint src scripts
npm audit
npm run build
```

Os procedimentos e resultados registrados estão em [TESTING.md](docs/TESTING.md).

## Capturas de tela

### Página pública

![Página pública](docs/screenshots/01-home.png)

### Autenticação

![Autenticação](docs/screenshots/02-login.png)

### Área do cliente

![Área do cliente](docs/screenshots/03-cliente.png)

### Painel administrativo

![Painel administrativo](docs/screenshots/05-admin.png)

### Relatórios gerenciais

![Relatórios gerenciais](docs/screenshots/08-relatorios.png)


## Estrutura do projeto

```text
src/
  app/
    admin/
    agendar/
    conta/
    login/
  lib/
scripts/
  reminder-worker.mjs
supabase/
  migrations/
  seed.sql
docs/
```

## Escopo e limitações

O AgendaFlow é uma demonstração independente para fins de aprendizado e portfólio.

Não utiliza dados institucionais reais e não está integrado a sistemas de produção.

O envio de lembretes é simulado localmente. Uma implantação real exigiria revisão adicional de segurança, operação, privacidade, monitoramento e entrega de mensagens.

## Autora

**Victoria Farias**

Profissional de Tecnologia da Informação, com atuação em desenvolvimento de sistemas, inteligência artificial, automação, infraestrutura e segurança da informação.

- GitHub: [VKF009-web](https://github.com/VKF009-web)
