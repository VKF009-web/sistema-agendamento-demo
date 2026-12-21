# Testes e validação

## Ambiente

Os testes foram realizados em ambiente local, utilizando:

- Next.js e Node.js.
- PostgreSQL e Supabase CLI.
- Docker.
- Supabase Studio.
- Mailpit.
- Usuários e registros demonstrativos.

## Resultados registrados

| Bateria de testes | Aprovados | Reprovados |
| --- | ---: | ---: |
| Autenticação | 8 | 0 |
| Reforço de segurança do banco | 7 | 0 |
| Autorização das RPCs | 33 | 0 |
| Integridade e consistência dos dados | 22 | 0 |
| Isolamento final do worker | 8 | 0 |

Os números correspondem às baterias executadas durante o desenvolvimento e não representam cobertura total do código.

## Autorização das RPCs

| Perfil | Executados | Aprovados |
| --- | ---: | ---: |
| Anônimo | 13 | 13 |
| Cliente | 12 | 12 |
| Administrador | 8 | 8 |
| Total | 33 | 33 |

As verificações simularam os papéis do PostgreSQL e as identidades autenticadas no banco local.

Foram testadas operações autorizadas, tentativas de acesso administrativo indevido e restrições das funções do worker.

## Integridade do banco

Foram executadas 22 consultas de consistência, incluindo:

- Verificação de registros órfãos.
- Validação dos intervalos de horários.
- Verificação de status e perfis.
- Identificação de reservas duplicadas.
- Identificação de lembretes inconsistentes.
- Controle de tentativas e tokens.
- Verificações temporais dos atendimentos.

Nenhuma inconsistência foi registrada na bateria executada.

## Testes finais do worker

| Verificação | Resultado |
| --- | --- |
| Reserva exclusiva | Aprovado |
| Token válido aceito | Aprovado |
| Token incorreto rejeitado | Aprovado |
| Finalização indevida rejeitada | Aprovado |
| Finalização válida | Aprovado |
| Reutilização de token rejeitada | Aprovado |
| Estado final consistente | Aprovado |
| Registro de auditoria | Aprovado |

Esses testes foram executados dentro de uma transação revertida ao final, sem envio de mensagens externas.

A simulação de entrega via Mailpit também foi validada durante o desenvolvimento.

## Validação do código

```bash
npx tsc --noEmit
npx eslint src scripts
npm audit --omit=dev
npm audit
npm run build
node --check scripts/reminder-worker.mjs
```

As verificações de TypeScript, ESLint, dependências e compilação foram reportadas como aprovadas no ambiente de desenvolvimento.

A consulta de vulnerabilidades deve ser repetida após atualizações de dependências.

## Checklist de regressão

- [ ] Página pública apresenta os serviços ativos.
- [ ] Login de cliente funciona.
- [ ] Login de administrador funciona.
- [ ] Cliente não consegue acessar a administração.
- [ ] Reserva duplicada é rejeitada.
- [ ] Bloqueio de horários funciona.
- [ ] Cancelamento e remarcação funcionam.
- [ ] Horário anterior permanece bloqueado após remarcação.
- [ ] Lembretes são registrados.
- [ ] Worker processa um lembrete fictício no Mailpit.
- [ ] Monitoramento administrativo funciona.
- [ ] Filtros e relatórios apresentam dados coerentes.
- [ ] Logout funciona.
- [ ] Interface funciona em tela de celular.

## Observações

As baterias SQL foram executadas no ambiente local durante o desenvolvimento.

O projeto ainda pode evoluir para uma suíte de testes versionada e integrada a uma pipeline de CI/CD, com testes de integração, concorrência e regressão automatizados.
