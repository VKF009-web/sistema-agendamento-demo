# Segurança do AgendaFlow

## Objetivo

O projeto adota defesa em profundidade, combinando autenticação, autorização, privilégios do banco, RLS e validações de regras de negócio.

## Autenticação e autorização

A autenticação é realizada pelo Supabase Auth.

Os perfis de acesso da aplicação são:

- `client`: usuário com acesso à área do cliente.
- `admin`: usuário autorizado a operar os módulos administrativos.

Os perfis possuem um indicador de atividade.

Contas inativas não podem acessar as operações protegidas destinadas aos clientes e administradores.

As verificações de perfil são realizadas no servidor e nas funções protegidas do banco.

## Row Level Security

Todas as seis tabelas do projeto possuem RLS habilitado:

- `profiles`
- `services`
- `time_slots`
- `appointments`
- `reminders`
- `audit_logs`

As políticas permitem somente as leituras necessárias, incluindo:

- Consulta de serviços ativos.
- Consulta do próprio perfil.
- Consulta dos próprios agendamentos por clientes ativos.

As escritas sensíveis são executadas pelas RPCs autorizadas.

## Operações privilegiadas

As funções administrativas utilizam `SECURITY DEFINER`, com `search_path` restrito e verificação interna do perfil administrativo.

O schema `agendaflow_private` não concede acesso direto aos papéis comuns da API.

## Isolamento do worker

O papel `service_role` possui acesso às três funções necessárias para processamento:

- `worker_claim_due_reminder`
- `worker_get_reminder`
- `worker_finish_reminder`

As permissões diretas desse papel nas seis tabelas do AgendaFlow foram revogadas, assim como seu acesso às RPCs não relacionadas ao worker.

Essa restrição é específica aos objetos do projeto. O papel continua sendo privilegiado no contexto global do Supabase.

A credencial não deve ser exposta no navegador, em variáveis `NEXT_PUBLIC_*`, em commits ou em capturas de tela.

## Integridade dos dados

A arquitetura utiliza:

- Chaves primárias.
- Chaves estrangeiras.
- Restrições de status.
- Restrições e verificações temporais.
- Prevenção de agendamentos duplicados.
- Controle transacional de alterações.
- Auditoria de operações relevantes.

## Segurança do processamento de lembretes

O processamento utiliza:

- `FOR UPDATE SKIP LOCKED` para seleção concorrente.
- Tokens exclusivos de reserva.
- Verificação de elegibilidade antes da entrega.
- Controle de até três tentativas.
- Intervalos progressivos entre tentativas.
- Encaminhamento de claims expirados para revisão.
- Limpeza de tokens após a finalização.
- Registro de operações na auditoria.

O Mailpit é utilizado exclusivamente como mecanismo local de simulação.

## Gestão de credenciais

O arquivo `.env.local` deve permanecer fora do controle de versão.

O arquivo `.env.example` contém somente nomes de variáveis, configurações locais públicas ou campos vazios.

Credenciais privilegiadas devem ser fornecidas ao worker em um ambiente separado.

Caso uma credencial real seja exposta, ela deve ser revogada ou rotacionada e o histórico do repositório precisa ser avaliado.

## Limitações e evolução

O AgendaFlow é um projeto demonstrativo, não um serviço de produção.

Antes de uma implantação real, recomenda-se avaliar:

- MFA administrativo.
- Limitação de requisições.
- Gestão de segredos.
- Backups e recuperação de desastres.
- Monitoramento centralizado.
- Retenção e proteção dos registros de auditoria.
- Privacidade e tratamento de dados pessoais.
- Idempotência e confirmação de entrega de mensagens.
- Concorrência entre cancelamento de atendimento e envio de lembrete.
- Testes adicionais de segurança e carga.

Os testes realizados representam uma validação local dos controles implementados, não uma certificação ou auditoria externa de segurança.
