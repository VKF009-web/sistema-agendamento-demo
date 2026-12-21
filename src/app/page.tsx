import { Suspense } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Clock3,
  ArrowRight,
  ShieldCheck,
  CalendarCheck,
} from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";

type Service = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
};

type Slot = {
  id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
};

type HomeProps = {
  searchParams: Promise<{
    servico?: string | string[];
  }>;
};

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "full",
  timeZone: "America/Sao_Paulo",
});

const timeFormatter = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function ServicesLoading() {
  return (
    <section id="servicos" className="container section">
      <div className="section-heading">
        <h2>Escolha um serviço</h2>

        <p>
          Consulte os horários disponíveis para atendimento.
        </p>
      </div>

      <div
        className="message"
        role="status"
        aria-live="polite"
      >
        Carregando serviços disponíveis...
      </div>
    </section>
  );
}

async function ServicesContent({
  searchParams,
}: HomeProps) {
  const params = await searchParams;

  const supabase = createPublicClient();

  const { data, error } = await supabase
    .from("services")
    .select("id, name, description, duration_minutes")
    .eq("active", true)
    .order("name");

  if (error) {
    console.error("Erro Supabase:", {
      code: error.code,
      message: error.message,
      hint: error.hint,
    });
  }

  const services = (data ?? []) as Service[];

  const selectedService = services.find(
    (service) => service.id === params.servico
  );

  let slots: Slot[] = [];
  let slotsError = false;

  if (selectedService) {
    const result = await supabase.rpc(
      "get_available_slots",
      {
        p_service_id: selectedService.id,
      }
    );

    slots = (result.data ?? []) as Slot[];

    slotsError = Boolean(result.error);
  }

  const groupedSlots = new Map<string, Slot[]>();

  for (const slot of slots) {
    const date = dateFormatter.format(
      new Date(slot.starts_at)
    );

    const group = groupedSlots.get(date) ?? [];

    group.push(slot);

    groupedSlots.set(date, group);
  }

  return (
    <>
      <section
        id="servicos"
        className="container section"
      >
        <div className="section-heading">
          <h2>Escolha um serviço</h2>

          <p>
            Consulte os horários disponíveis para atendimento.
          </p>
        </div>

        {error ? (
          <div className="message">
            Não foi possível carregar os serviços.
            Verifique a conexão com o Supabase.
          </div>
        ) : services.length === 0 ? (
          <div className="message">
            Nenhum serviço disponível no momento.
          </div>
        ) : (
          <div className="services-grid">
            {services.map((service) => (
              <article
                key={service.id}
                className={`service-card ${
                  selectedService?.id === service.id
                    ? "selected"
                    : ""
                }`}
              >
                <div className="service-icon">
                  <CalendarDays size={25} />
                </div>

                <h3>{service.name}</h3>

                <p>{service.description}</p>

                <div className="duration">
                  <Clock3 size={17} />

                  {service.duration_minutes} minutos
                </div>

                <Link
                  href={`/?servico=${service.id}#horarios`}
                  className="service-button"
                >
                  Consultar horários

                  <ArrowRight size={17} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedService && (
        <section
          id="horarios"
          className="container section"
        >
          <div className="section-heading">
            <h2>Horários disponíveis</h2>

            <p>
              {selectedService.name} · Horário de Brasília
            </p>
          </div>

          {slotsError ? (
            <div className="message">
              Não foi possível consultar os horários.
            </div>
          ) : slots.length === 0 ? (
            <div className="message">
              Nenhum horário disponível para este serviço.
            </div>
          ) : (
            <div className="dates-grid">
              {Array.from(groupedSlots.entries()).map(
                ([date, items]) => (
                  <article
                    key={date}
                    className="date-card"
                  >
                    <h3>{date}</h3>

                    <div className="slots-grid">
                      {items.map((slot) => (
                        <div
                          key={slot.id}
                          className="slot"
                        >
                          <Clock3 size={16} />

                          <time dateTime={slot.starts_at}>
                            {timeFormatter.format(
                              new Date(slot.starts_at)
                            )}
                          </time>
                        </div>
                      ))}
                    </div>
                  </article>
                )
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}

export default function Home({
  searchParams,
}: HomeProps) {
  return (
    <>
      <header className="header">
        <div className="container header-content">
          <Link href="/" className="brand">
            <span className="brand-icon">
              <CalendarDays size={24} />
            </span>

            Agenda<span>Flow</span>
          </Link>

          <nav>
            <a href="#servicos">Serviços</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container hero-content">
            <div>
              <span className="eyebrow">
                Plataforma de agendamentos
              </span>

              <h1>
                Seu próximo atendimento começa aqui.
              </h1>

              <p>
                Consulte os serviços disponíveis e encontre
                o melhor horário para você.
              </p>

              <a
                href="#servicos"
                className="primary-button"
              >
                Consultar serviços

                <ArrowRight size={19} />
              </a>
            </div>

            <div className="hero-card">
              <CalendarCheck size={40} />

              <h2>Agende com facilidade</h2>

              <div className="feature">
                <CalendarDays size={21} />

                Horários atualizados
              </div>

              <div className="feature">
                <Clock3 size={21} />

                Atendimento organizado
              </div>

              <div className="feature">
                <ShieldCheck size={21} />

                Controle seguro de acesso
              </div>
            </div>
          </div>
        </section>

        <Suspense fallback={<ServicesLoading />}>
          <ServicesContent
            searchParams={searchParams}
          />
        </Suspense>
      </main>

      <footer className="footer">
        <div className="container footer-content">
          <strong>AgendaFlow</strong>

          <span>
            Projeto demonstrativo · Victoria Farias
          </span>
        </div>
      </footer>
    </>
  );
}