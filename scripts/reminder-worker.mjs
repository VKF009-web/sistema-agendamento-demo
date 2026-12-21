import { createClient } from "@supabase/supabase-js";
import { setTimeout as delay } from "node:timers/promises";

// =====================================================
// CONFIGURAÇÕES
// =====================================================

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL;

const SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY;

const MAILPIT_URL =
  "http://127.0.0.1:54324/api/v1/send";

const TIME_ZONE = "America/Sao_Paulo";

const MAX_BATCH = 20;
const INTERVAL_MS = 60_000;
const REQUEST_TIMEOUT = 10_000;

const WATCH_MODE = process.argv.includes("--watch");

let stopping = false;

const stopController = new AbortController();

// =====================================================
// SEGURANÇA DO AMBIENTE
// =====================================================

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    "Variáveis de ambiente do worker não configuradas."
  );

  process.exit(1);
}

const localUrl = new URL(SUPABASE_URL);

if (
  localUrl.protocol !== "http:" ||
  !["127.0.0.1", "localhost"].includes(
    localUrl.hostname
  ) ||
  localUrl.port !== "54321" ||
  localUrl.pathname !== "/" ||
  localUrl.username ||
  localUrl.password ||
  localUrl.search ||
  localUrl.hash
) {
  console.error(
    "Por segurança, este worker aceita apenas o Supabase local."
  );

  process.exit(1);
}

try {
  const parts = SERVICE_ROLE_KEY.split(".");

  if (parts.length !== 3) {
    throw new Error();
  }

  const claims = JSON.parse(
    Buffer.from(parts[1], "base64url").toString()
  );

  if (claims.role !== "service_role") {
    throw new Error();
  }

} catch {
  console.error(
    "A credencial não possui o formato esperado de service_role."
  );

  process.exit(1);
}

// =====================================================
// CLIENTE SUPABASE
// =====================================================

const supabase = createClient(
  SUPABASE_URL,
  SERVICE_ROLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }
);

// =====================================================
// FUNÇÕES AUXILIARES
// =====================================================

function log(message) {
  console.log(
    `[${new Date().toISOString()}] ${message}`
  );
}

function formatDate(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function formatTime(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function isDemoEmail(email) {
  if (typeof email !== "string") {
    return false;
  }

  return /^[^\s@]+@example\.(com|org|net)$/i.test(
    email
  );
}

async function callRpc(name, params) {
  const { data, error } = await supabase.rpc(
    name,
    params
  );

  if (error) {
    throw new Error(`Falha na função ${name}.`);
  }

  return data;
}

// =====================================================
// RESERVAR LEMBRETE
// =====================================================

async function claimReminder() {
  const data = await callRpc(
    "worker_claim_due_reminder"
  );

  if (!Array.isArray(data)) {
    throw new Error(
      "Resposta inválida ao consultar a fila."
    );
  }

  return data[0] ?? null;
}

// =====================================================
// CONSULTAR LEMBRETE
// =====================================================

async function getReminder(claim) {
  const data = await callRpc(
    "worker_get_reminder",
    {
      p_reminder_id: claim.reminder_id,
      p_claim_token: claim.claim_token,
    }
  );

  if (!Array.isArray(data)) {
    throw new Error(
      "Resposta inválida ao consultar o lembrete."
    );
  }

  return data[0] ?? null;
}

// =====================================================
// FINALIZAR LEMBRETE
// =====================================================

async function finishReminder(
  claim,
  outcome,
  errorMessage = null
) {
  const result = await callRpc(
    "worker_finish_reminder",
    {
      p_reminder_id: claim.reminder_id,
      p_claim_token: claim.claim_token,
      p_outcome: outcome,
      p_error: errorMessage,
    }
  );

  if (result !== true) {
    log(
      "Lembrete cancelado ou alterado durante o processamento."
    );

    return;
  }

  const finalOutcome =
    outcome === "retry" &&
    claim.attempt_count >= 3
      ? "failed"
      : outcome;

  log(
    `Lembrete ${claim.reminder_id}: ${finalOutcome}. ` +
    `Tentativa ${claim.attempt_count}.`
  );
}

// =====================================================
// CONSTRUIR E ENVIAR E-MAIL
// =====================================================

async function sendReminder(reminder) {
  const clientName = (
    reminder.client_name || "Cliente"
  )
    .replace(/[\r\n]+/g, " ")
    .slice(0, 100);

  const date = formatDate(reminder.starts_at);

  const startTime = formatTime(
    reminder.starts_at
  );

  const endTime = formatTime(
    reminder.ends_at
  );

  const message = {
    From: {
      Name: "AgendaFlow",
      Email: "notificacoes@agendaflow.example",
    },

    To: [
      {
        Name: clientName,
        Email: reminder.client_email,
      },
    ],

    Subject: "AgendaFlow - Lembrete de agendamento",

    Text: [
      `Olá, ${clientName}!`,
      "",
      "Este é um lembrete do seu próximo atendimento.",
      "",
      `Serviço: ${reminder.service_name}`,
      `Data: ${date}`,
      `Horário: ${startTime} às ${endTime}`,
      "",
      "Acesse sua conta no AgendaFlow para consultar",
      "os detalhes do agendamento.",
      "",
      "Atenciosamente,",
      "Equipe AgendaFlow",
      "",
      "Mensagem de demonstração.",
      `Referência: ${reminder.reminder_id}`,
    ].join("\n"),
  };

  try {
    const response = await fetch(MAILPIT_URL, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(message),

      redirect: "error",

      signal: AbortSignal.timeout(
        REQUEST_TIMEOUT
      ),
    });

    if (response.body) {
      await response.body.cancel().catch(() => {});
    }

    if (response.ok) {
      return {
        outcome: "simulated",
        error: null,
      };
    }

    if (response.status === 429) {
      return {
        outcome: "retry",
        error:
          "Mailpit limitou a requisição. Nova tentativa programada.",
      };
    }

    return {
      outcome: "failed",
      error:
        `Mailpit retornou HTTP ${response.status}. ` +
        "Verificar antes de reenviar.",
    };

  } catch (error) {

    if (error?.cause?.code === "ECONNREFUSED") {
      return {
        outcome: "retry",
        error:
          "Conexão recusada pelo Mailpit.",
      };
    }

    return {
      outcome: "failed",
      error:
        "Não foi possível confirmar a entrega. " +
        "Revisão manual necessária.",
    };

  }
}

// =====================================================
// PROCESSAR UM LEMBRETE
// =====================================================

async function processOneReminder() {
  const claim = await claimReminder();

  if (!claim) {
    return false;
  }

  let reminder;

  try {
    reminder = await getReminder(claim);

  } catch {
    await finishReminder(
      claim,
      "retry",
      "Falha ao consultar os dados antes do envio."
    );

    return true;
  }

  if (!reminder) {
    await finishReminder(
      claim,
      "cancelled",
      "Agendamento não está mais elegível."
    );

    return true;
  }

  if (!isDemoEmail(reminder.client_email)) {
    await finishReminder(
      claim,
      "failed",
      "Destinatário não pertence ao domínio de demonstração."
    );

    return true;
  }

  const delivery = await sendReminder(reminder);

  await finishReminder(
    claim,
    delivery.outcome,
    delivery.error
  );

  return true;
}

// =====================================================
// PROCESSAR FILA
// =====================================================

async function runCycle() {
  log("Iniciando verificação da fila.");

  let processed = 0;

  for (let i = 0; i < MAX_BATCH; i++) {

    if (stopping) {
      break;
    }

    const found = await processOneReminder();

    if (!found) {
      break;
    }

    processed++;
  }

  log(`Lembretes processados: ${processed}.`);

  if (processed === 0) {
    log("Nenhum lembrete elegível.");
  }
}

// =====================================================
// ENCERRAMENTO CONTROLADO
// =====================================================

function stopWorker() {
  if (stopping) {
    return;
  }

  stopping = true;

  stopController.abort();

  log("Encerrando worker...");
}

process.on("SIGINT", stopWorker);
process.on("SIGTERM", stopWorker);

// =====================================================
// INICIALIZAÇÃO
// =====================================================

async function main() {
  log("AgendaFlow Reminder Worker iniciado.");

  log(
    WATCH_MODE
      ? "Modo automático: a cada 60 segundos."
      : "Modo de execução única."
  );

  do {

    try {
      await runCycle();

    } catch {
      log(
        "Falha no processamento da fila. " +
        "Reservas interrompidas serão revisadas após expirar."
      );

      if (!WATCH_MODE) {
        process.exitCode = 1;
        break;
      }
    }

    if (!WATCH_MODE || stopping) {
      break;
    }

    try {
      await delay(
        INTERVAL_MS,
        undefined,
        {
          signal: stopController.signal,
        }
      );

    } catch {
      break;
    }

  } while (!stopping);

  log("Worker finalizado.");
}

await main();