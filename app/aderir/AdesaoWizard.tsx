"use client";

import { useEffect, useRef, useState } from "react";
import type { IconType } from "react-icons";
import {
  LuArrowRight,
  LuCheck,
  LuExternalLink,
  LuLoaderCircle,
  LuReceipt,
  LuSmartphone,
} from "react-icons/lu";
import {
  AdesaoError,
  confirmarCodigo,
  consultarPagamento,
  criarPagamento,
  enviarCodigo,
  METODOS_PAGAMENTO,
  procurarRnavt,
  type AgenciaRnavt,
  type MetodoPagamento,
  type Pagamento,
} from "@/lib/adesao";
import { cx } from "@/lib/cx";
import {
  DURACAO_LABELS,
  DURACAO_PERIOD_SUFFIX,
  formatPlanoPrice,
  PLATFORM_URL,
  type DuracaoSubscricao,
  type Plano,
} from "@/lib/site-data";
import styles from "./adesao.module.css";

const PASSOS = [
  "Plano",
  "Subscrição",
  "Agência",
  "Email",
  "Verificação",
  "Pagamento",
  "Acesso",
];
const PLANO = 0;
const DURACAO = 1;
const AGENCIA = 2;
const EMAIL = 3;
const CODIGO = 4;
const PAGAMENTO = 5;
const FIM = 6;
const RESEND_SECONDS = 30;
const MESES: Record<DuracaoSubscricao, number> = { mensal: 1, semestral: 6, anual: 12 };

const METODO_ICONS: Record<MetodoPagamento, IconType> = {
  mbway: LuSmartphone,
  multibanco: LuReceipt,
};
/** De quantos em quantos ms perguntamos ao servidor se o pagamento já entrou. */
const POLL_MBWAY_MS = 3000;
const POLL_MULTIBANCO_MS = 15000;

/** "123456789" → "123 456 789" (referências e telemóveis em grupos de 3). */
function grupos3(numero: string) {
  return numero.replace(/(\d{3})(?=\d)/g, "$1 ");
}

type AdesaoWizardProps = {
  planos: Plano[];
  selectedSlug: string;
  onSelectPlano: (slug: string) => void;
  duracao: DuracaoSubscricao;
  onDuracaoChange: (duracao: DuracaoSubscricao) => void;
  /** Enterprise não subscreve aqui: passa para o pedido de contacto comercial. */
  onEnterprise: () => void;
};

/** Poupança face a pagar mês a mês durante o mesmo período (0 quando não há). */
function poupanca(plano: Plano, duracao: DuracaoSubscricao) {
  const mensal = plano.precos.mensal;
  const preco = plano.precos[duracao];
  if (mensal === null || preco === null || MESES[duracao] === 1) return 0;
  return Math.round((1 - preco / (mensal * MESES[duracao])) * 100);
}

/**
 * Switching plans closes one feature list while the next one opens. Both
 * end at the same height, but mid-animation the two don't always add up,
 * so the card briefly shrinks and grows back. Holding the list's current
 * height until the animation ends keeps the card still.
 */
function holdHeight(element: HTMLElement | null) {
  if (!element) return;
  element.style.minHeight = `${element.getBoundingClientRect().height}px`;
  window.setTimeout(() => {
    element.style.minHeight = "";
  }, 450);
}

function mensagemErro(error: unknown) {
  return error instanceof AdesaoError
    ? error.message
    : "Não foi possível continuar. Verifica a ligação e tenta outra vez.";
}

/** Error text under a field, named by the field's aria-describedby. */
function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p id={id} className={styles.fieldError} role="alert">
      {message}
    </p>
  );
}

/** Masked email that, when it has to wrap, breaks before the "@" instead of mid-word. */
function EmailText({ email }: { email: string }) {
  const at = email.indexOf("@");
  if (at <= 0) return <>{email}</>;
  return (
    <span>
      {email.slice(0, at)}
      <wbr />
      {email.slice(at)}
    </span>
  );
}

export function AdesaoWizard({
  planos,
  selectedSlug,
  onSelectPlano,
  duracao,
  onDuracaoChange,
  onEnterprise,
}: AdesaoWizardProps) {
  const [step, setStep] = useState(PLANO);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [rnavt, setRnavt] = useState("");
  const [agencia, setAgencia] = useState<AgenciaRnavt | null>(null);
  const [emailId, setEmailId] = useState<number | null>(null);
  const [codigo, setCodigo] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [resent, setResent] = useState(false);
  const [metodo, setMetodo] = useState<MetodoPagamento | null>(null);
  const [telemovel, setTelemovel] = useState("");
  const [pagamento, setPagamento] = useState<Pagamento | null>(null);
  const [segundosMbway, setSegundosMbway] = useState(0);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const slideRef = useRef<HTMLDivElement | null>(null);
  const durationRef = useRef<HTMLFieldSetElement | null>(null);
  const firstRender = useRef(true);

  const plano = planos.find((p) => p.slug === selectedSlug) ?? null;
  const isEnterprise = plano?.requires_sales_contact ?? false;
  const price = plano ? plano.precos[duracao] : null;
  const done = step === FIM;
  const aguardaMbway = step === PAGAMENTO && pagamento?.metodo === "mbway" && pagamento.estado === "pendente";
  const pago = pagamento?.estado === "pago";
  const email = agencia?.emails.find((e) => e.id === emailId)?.email ?? "";
  const errorId = `adesao-erro-${step}`;
  const describedBy = error ? errorId : undefined;

  // New slide: move focus to its heading so keyboard and screen-reader users follow along.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [step]);

  // Failed check: focus the field that needs fixing (its error is announced by role="alert").
  useEffect(() => {
    if (!error) return;
    const slide = slideRef.current;
    const control =
      slide?.querySelector<HTMLInputElement>('input[aria-invalid="true"]') ??
      slide?.querySelector<HTMLInputElement>('fieldset[aria-invalid="true"] input:checked') ??
      slide?.querySelector<HTMLInputElement>('fieldset[aria-invalid="true"] input');
    control?.focus();
  }, [error]);

  // Duration step: the "Poupa X%" tags move under the name together. If any
  // one of them would not fit beside its name, all of them go below, so the
  // cards keep one shape. Measured against the name column, which stacking
  // does not change, so the check never flips back and forth.
  useEffect(() => {
    if (step !== DURACAO) return;
    const fieldset = durationRef.current;
    if (!fieldset) return;

    const update = () => {
      const tight = Array.from(fieldset.querySelectorAll<HTMLElement>("[data-duration-name]")).some(
        (name) => {
          const badge = name.querySelector<HTMLElement>("[data-saving]");
          const label = name.firstChild;
          if (!badge || !label) return false;
          const range = document.createRange();
          range.selectNodeContents(label);
          const gap = parseFloat(getComputedStyle(name).columnGap) || 0;
          const needed = range.getBoundingClientRect().width + gap + badge.getBoundingClientRect().width;
          return needed > name.clientWidth + 0.5;
        },
      );
      fieldset.toggleAttribute("data-stack-badges", tight);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(fieldset);
    document.fonts?.ready.then(update);
    return () => observer.disconnect();
  }, [step, selectedSlug]);

  // Pagamento pendente: perguntar ao servidor, de tempos a tempos, se já entrou.
  // MB WAY no passo de pagamento (o cliente tem 4 minutos para aceitar na app);
  // Multibanco no ecrã final (a página muda sozinha quando o callback chegar).
  const orderId = pagamento?.orderId;
  const pendente = pagamento?.estado === "pendente";
  const metodoPendente = pagamento?.metodo;
  useEffect(() => {
    if (!orderId || !pendente) return;
    const aEsperarMbway = metodoPendente === "mbway" && step === PAGAMENTO;
    const aEsperarMb = metodoPendente === "multibanco" && step === FIM;
    if (!aEsperarMbway && !aEsperarMb) return;

    let ativo = true;
    const id = window.setInterval(async () => {
      try {
        const atual = await consultarPagamento(orderId);
        if (!ativo || atual.estado === "pendente") return;
        setPagamento(atual);
        if (atual.metodo !== "mbway") return;
        if (atual.estado === "pago") {
          setDirection("forward");
          setStep(FIM);
        } else {
          setError(
            atual.estado === "recusado"
              ? "O pagamento MB WAY foi recusado. Tenta outra vez ou escolhe Multibanco."
              : "O pedido MB WAY expirou. Tenta outra vez ou escolhe Multibanco.",
          );
        }
      } catch {
        // Falha de rede pontual: tenta outra vez no próximo intervalo.
      }
    }, aEsperarMbway ? POLL_MBWAY_MS : POLL_MULTIBANCO_MS);
    return () => {
      ativo = false;
      window.clearInterval(id);
    };
  }, [orderId, pendente, metodoPendente, step]);

  // Contagem decrescente dos 4 minutos do MB WAY.
  const expiraEm = aguardaMbway ? pagamento?.expiraEm : undefined;
  useEffect(() => {
    if (!expiraEm) return;
    const atualizar = () =>
      setSegundosMbway(Math.max(0, Math.round((Date.parse(expiraEm) - Date.now()) / 1000)));
    atualizar();
    const id = window.setInterval(atualizar, 1000);
    return () => window.clearInterval(id);
  }, [expiraEm]);

  // Countdown for "Reenviar código".
  useEffect(() => {
    if (resendIn <= 0) return;
    const id = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendIn]);

  function go(next: number) {
    setDirection(next > step ? "forward" : "back");
    setError(null);
    setStep(next);
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(mensagemErro(err));
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    if (step === PLANO) {
      if (!plano) return setError("Escolhe um plano para continuar.");
      if (isEnterprise) return onEnterprise();
      go(DURACAO);
    } else if (step === DURACAO) {
      if (price === null) return setError("Escolhe durante quanto tempo queres subscrever.");
      go(AGENCIA);
    } else if (step === AGENCIA) {
      if (!/^\d{1,6}$/.test(rnavt)) {
        return setError("Indica o RNAVT da tua agência");
      }
      void run(async () => {
        const found = await procurarRnavt(rnavt);
        setAgencia(found);
        if (!found.emails.some((e) => e.id === emailId)) setEmailId(null);
        go(EMAIL);
      });
    } else if (step === EMAIL) {
      if (emailId === null) return setError("Escolhe o email que fica associado à conta.");
      void run(async () => {
        await enviarCodigo(emailId);
        setCodigo("");
        setResent(false);
        setResendIn(RESEND_SECONDS);
        go(CODIGO);
      });
    } else if (step === CODIGO) {
      if (!/^\d{6}$/.test(codigo)) {
        return setError("Escreve os 6 algarismos do código que enviámos por email.");
      }
      void run(async () => {
        await confirmarCodigo(codigo);
        go(PAGAMENTO);
      });
    } else if (step === PAGAMENTO) {
      if (aguardaMbway) return;
      if (!metodo || !plano || price === null) return setError("Escolhe como queres pagar a subscrição.");
      if (metodo === "mbway" && !/^9\d{8}$/.test(telemovel)) {
        return setError("Indica o número de telemóvel associado ao MB WAY.");
      }
      void run(async () => {
        // O TravelPlus regista o pedido na adesão e pede o pagamento (o valor é o do plano lá).
        const criado = await criarPagamento({
          plano: plano.slug,
          duracao,
          metodo,
          telemovel: metodo === "mbway" ? telemovel : undefined,
        });
        setPagamento(criado);
        // Multibanco: mostra já a referência. MB WAY: fica neste passo à espera da app.
        if (criado.metodo === "multibanco") go(FIM);
      });
    }
  }

  function resend() {
    if (busy || resendIn > 0 || emailId === null) return;
    void run(async () => {
      await enviarCodigo(emailId);
      setResent(true);
      setResendIn(RESEND_SECONDS);
    });
  }

  const submitLabel =
    step === PLANO && isEnterprise
      ? "Pedir contacto comercial"
      : step === EMAIL
        ? "Enviar"
        : step === PAGAMENTO
          ? price !== null
            ? `Pagar ${formatPlanoPrice(price)}`
            : "Pagar"
          : "Continuar";

  return (
    <div className={styles.shell}>
      <aside className={styles.rail}>
        <h1 className={styles.title}>Aderir ao TravelPlus</h1>
        <div className={styles.mobileProgress}>
          <p className={styles.progressText}>
            Passo {step + 1} de {PASSOS.length}
            <span aria-hidden="true"> · </span>
            <strong>{PASSOS[step]}</strong>
          </p>
          <div className={styles.progressBar} aria-hidden="true">
            <span style={{ transform: `scaleX(${(step + 1) / PASSOS.length})` }} />
          </div>
        </div>
        <nav aria-label="Passos da adesão">
          <ol className={styles.steps}>
            {PASSOS.map((label, i) => {
              const isCurrent = i === step;
              const isDone = i < step || done;
              // Finished steps stay reachable until the subscription is done.
              const canReturn = i < step && !done && !busy && !aguardaMbway;
              const content = (
                <>
                  <span className={styles.stepDot} aria-hidden="true">
                    {isDone ? <LuCheck /> : i + 1}
                  </span>
                  <span className={styles.stepLabel}>{label}</span>
                  {isDone ? <span className={styles.visuallyHidden}> (concluído)</span> : null}
                </>
              );
              return (
                <li
                  key={label}
                  className={cx(
                    styles.step,
                    isDone && styles.stepDone,
                    isCurrent && !done && styles.stepCurrent,
                  )}
                  aria-current={isCurrent ? "step" : undefined}
                >
                  {canReturn ? (
                    <button type="button" className={styles.stepButton} onClick={() => go(i)}>
                      {content}
                    </button>
                  ) : (
                    <span className={styles.stepButton}>{content}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      </aside>

      <div className={styles.panel}>
        <p className={styles.visuallyHidden} aria-live="polite">
          Passo {step + 1} de {PASSOS.length}: {PASSOS[step]}
        </p>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div
            key={step}
            ref={slideRef}
            className={cx(styles.slide, direction === "back" && styles.slideBack)}
          >
            {step === PLANO ? (
              <>
                <header className={styles.slideHead}>
                  <h2 ref={headingRef} tabIndex={-1} className={styles.slideTitle}>
                    Escolhe o plano da agência
                  </h2>
                  <p className={styles.slideLead}>
                    Podes mudar de plano mais tarde, a partir da plataforma.
                  </p>
                </header>
                <fieldset
                  className={styles.options}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy}
                >
                  <legend className={styles.visuallyHidden}>Plano</legend>
                  {planos.map((option) => {
                    const active = selectedSlug === option.slug;
                    return (
                      <label
                        key={option.slug}
                        className={cx(styles.option, styles.optionPlan, active && styles.optionActive)}
                      >
                        <input
                          type="radio"
                          name="plano"
                          value={option.slug}
                          checked={active}
                          onChange={(e) => {
                            holdHeight(e.currentTarget.closest("fieldset"));
                            onSelectPlano(option.slug);
                            setError(null);
                          }}
                        />
                        <span className={styles.radio} aria-hidden="true" />
                        <span className={styles.optionBody}>
                          <span className={styles.optionName}>{option.nome}</span>
                          {/* Its own grid item: a tab on the card's top border from
                              600px, a line under the plan name on phones. */}
                          {option.highlighted ? (
                            <span className={cx(styles.badge, styles.badgeSoft)}>Mais escolhido</span>
                          ) : null}
                          <span className={styles.optionText}>{option.descricao}</span>
                          <span
                            className={cx(styles.includesWrap, active && styles.includesOpen)}
                            aria-hidden={!active}
                            inert={!active}
                          >
                            <span className={styles.includesClip}>
                              {/* Every plan's list sits in the same grid cell; only this
                                  plan's is visible. The open card always takes the height
                                  of the longest list, so the form keeps one height
                                  whichever plan is picked. */}
                              <span className={styles.includesStack}>
                                {planos.map((p) => (
                                  <ul
                                    key={p.slug}
                                    className={cx(
                                      styles.includes,
                                      p.slug !== option.slug && styles.includesSizer,
                                    )}
                                    aria-hidden={p.slug !== option.slug ? true : undefined}
                                  >
                                    {p.feature_highlights.map((item) => (
                                      <li key={item}>
                                        <LuCheck aria-hidden="true" />
                                        {item}
                                      </li>
                                    ))}
                                  </ul>
                                ))}
                              </span>
                            </span>
                          </span>
                        </span>
                        <span className={styles.optionPrice}>
                          {option.requires_sales_contact || option.precos.mensal === null ? (
                            <span className={styles.optionPriceNote}>Sob consulta</span>
                          ) : (
                            <>
                              <strong>{formatPlanoPrice(option.precos.mensal)}</strong>
                              <small>/ mês</small>
                            </>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                <FieldError id={errorId} message={error} />
              </>
            ) : null}

            {step === DURACAO && plano ? (
              <>
                <header className={styles.slideHead}>
                  <h2 ref={headingRef} tabIndex={-1} className={styles.slideTitle}>
                    Escolhe a duração
                  </h2>
                  <p className={styles.slideLead}>
                    Plano {plano.nome}. Quanto mais longo o período, menos pagas por mês.
                  </p>
                </header>
                <fieldset
                  ref={durationRef}
                  className={cx(styles.options, styles.durationOptions)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy}
                >
                  <legend className={styles.visuallyHidden}>Duração</legend>
                  {(Object.keys(DURACAO_LABELS) as DuracaoSubscricao[]).map((key) => {
                    const optionPrice = plano.precos[key];
                    if (optionPrice === null) return null;
                    const saving = poupanca(plano, key);
                    const active = duracao === key;
                    return (
                      <label
                        key={key}
                        className={cx(styles.option, styles.optionDuration, active && styles.optionActive)}
                      >
                        <input
                          type="radio"
                          name="duracao"
                          value={key}
                          checked={active}
                          onChange={() => {
                            onDuracaoChange(key);
                            setError(null);
                          }}
                        />
                        <span className={styles.radio} aria-hidden="true" />
                        <span className={styles.optionBody}>
                          <span className={styles.optionName} data-duration-name="">
                            {DURACAO_LABELS[key]}
                            {saving > 0 ? (
                              <span className={cx(styles.badge, styles.badgeSoft)} data-saving="">
                                Poupa {saving}%
                              </span>
                            ) : null}
                          </span>
                          <span className={styles.optionText}>
                            {MESES[key] > 1
                              ? `${formatPlanoPrice(Math.round(optionPrice / MESES[key]))} /mês`
                              : "Pago mensalmente"}
                          </span>
                        </span>
                        <span className={styles.optionPrice}>
                          <strong>{formatPlanoPrice(optionPrice)}</strong>
                          <small>{DURACAO_PERIOD_SUFFIX[key]}</small>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                <FieldError id={errorId} message={error} />
              </>
            ) : null}

            {step === AGENCIA ? (
              <>
                <header className={styles.slideHead}>
                  <h2 ref={headingRef} tabIndex={-1} className={styles.slideTitle}>
                    Identifica a tua agência
                  </h2>
                  <p className={styles.slideLead}>
                    O RNAVT vai servir para encontrarmos os emails que tens registados na tua
                    agência.
                  </p>
                </header>
                <div className={styles.field}>
                  <div className={styles.float}>
                  <input
                    id="rnavt"
                    name="rnavt"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoComplete="off"
                    placeholder=" "
                    value={rnavt}
                    onChange={(e) => {
                      setRnavt(e.target.value.replace(/\D/g, ""));
                      setError(null);
                    }}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    className={styles.inputNumber}
                  />
                  <label htmlFor="rnavt">RNAVT</label>
                  </div>
                  <FieldError id={errorId} message={error} />
                </div>
              </>
            ) : null}

            {step === EMAIL && agencia ? (
              <>
                <header className={styles.slideHead}>
                  <h2 ref={headingRef} tabIndex={-1} className={styles.slideTitle}>
                    Escolhe o email da conta
                  </h2>
                  <p className={styles.slideLead}>
                    {agencia.emails.length === 0
                      ? "Não encontramos nenhum e-mail associado ao teu RNAVT."
                      : agencia.emails.length === 1
                        ? "Encontramos 1 e-mail associado ao teu RNAVT."
                        : `Encontramos ${agencia.emails.length} e-mails associados ao teu RNAVT. Escolhe o e-mail para o qual deve ser enviado o código de verificação.`}
                  </p>
                </header>
                <fieldset
                  className={styles.options}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy}
                >
                  <legend className={styles.visuallyHidden}>Email da conta</legend>
                  {agencia.emails.map((option) => {
                    const active = emailId === option.id;
                    return (
                      <label
                        key={option.id}
                        className={cx(styles.option, styles.optionCompact, active && styles.optionActive)}
                      >
                        <input
                          type="radio"
                          name="email"
                          value={option.id}
                          checked={active}
                          onChange={() => {
                            setEmailId(option.id);
                            setError(null);
                          }}
                        />
                        <span className={styles.radio} aria-hidden="true" />
                        <span className={styles.optionBody}>
                          <span className={styles.optionName}>
                            <EmailText email={option.email} />
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                <FieldError id={errorId} message={error} />
              </>
            ) : null}

            {step === CODIGO ? (
              <>
                <header className={styles.slideHead}>
                  <h2 ref={headingRef} tabIndex={-1} className={styles.slideTitle}>
                    Confirma o email
                  </h2>
                  <p className={styles.slideLead}>
                    Enviámos um código de 6 algarismos para <strong>{email}</strong>.
                  </p>
                </header>
                <div className={styles.field}>
                  <div className={styles.float}>
                  <input
                    id="codigo"
                    name="codigo"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoComplete="one-time-code"
                    placeholder=" "
                    value={codigo}
                    onChange={(e) => {
                      setCodigo(e.target.value.replace(/\D/g, ""));
                      setError(null);
                    }}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={describedBy}
                    className={styles.inputCode}
                  />
                  <label htmlFor="codigo">Código de verificação</label>
                  </div>
                  <FieldError id={errorId} message={error} />
                </div>
                <div className={styles.inlineActions}>
                  <button
                    type="button"
                    className={styles.textButton}
                    onClick={resend}
                    disabled={busy || resendIn > 0}
                  >
                    {resendIn > 0 ? `Reenviar código em ${resendIn}s` : "Reenviar código"}
                  </button>
                  <button
                    type="button"
                    className={styles.textButton}
                    onClick={() => go(EMAIL)}
                    disabled={busy}
                  >
                    Usar outro email
                  </button>
                </div>
                {resent ? (
                  <p className={styles.notice} role="status">
                    Enviámos um novo código. O anterior deixou de ser válido.
                  </p>
                ) : null}
              </>
            ) : null}

            {aguardaMbway && pagamento ? (
              <div className={styles.doneSlide}>
                <span className={cx(styles.doneIcon, styles.waitIcon)} aria-hidden="true">
                  <LuSmartphone />
                </span>
                <h2 ref={headingRef} tabIndex={-1} className={styles.doneTitle}>
                  Confirma na app MB WAY
                </h2>
                <p className={styles.slideLead}>
                  Enviámos um pedido de <strong>{formatPlanoPrice(pagamento.valor)}</strong> para o
                  número <strong>{grupos3(telemovel)}</strong>. Abre a app MB WAY e aceita o
                  pagamento.
                </p>
                <p className={styles.notice} role="status">
                  <LuLoaderCircle className={styles.spinner} aria-hidden="true" /> A aguardar
                  confirmação · {Math.floor(segundosMbway / 60)}:
                  {String(segundosMbway % 60).padStart(2, "0")}
                </p>
                <button
                  type="button"
                  className={styles.textButton}
                  onClick={() => {
                    setPagamento(null);
                    setError(null);
                  }}
                >
                  Cancelar e escolher outro método
                </button>
              </div>
            ) : null}

            {step === PAGAMENTO && plano && !aguardaMbway ? (
              <>
                <header className={styles.slideHead}>
                  <h2 ref={headingRef} tabIndex={-1} className={styles.slideTitle}>
                    Escolhe como pagar
                  </h2>
                  <p className={styles.slideLead}>
                    Plano {plano.nome}, {DURACAO_LABELS[duracao].toLowerCase()}:{" "}
                    <strong>
                      {price !== null ? formatPlanoPrice(price) : "—"} {DURACAO_PERIOD_SUFFIX[duracao]}
                    </strong>
                  </p>
                </header>
                <fieldset
                  className={cx(styles.options, styles.optionsGrid)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={describedBy}
                >
                  <legend className={styles.visuallyHidden}>Método de pagamento</legend>
                  {METODOS_PAGAMENTO.map((option) => {
                    const active = metodo === option.id;
                    const Icon = METODO_ICONS[option.id];
                    return (
                      <label
                        key={option.id}
                        className={cx(styles.option, styles.optionTile, active && styles.optionActive)}
                      >
                        <input
                          type="radio"
                          name="metodo"
                          value={option.id}
                          checked={active}
                          onChange={() => {
                            setMetodo(option.id);
                            setPagamento(null);
                            setError(null);
                          }}
                        />
                        <span className={styles.tileIcon} aria-hidden="true">
                          <Icon />
                        </span>
                        <span className={cx(styles.radio, styles.checkbox)} aria-hidden="true" />
                        <span className={styles.optionBody}>
                          <span className={styles.optionName}>{option.label}</span>
                          <span className={styles.optionText}>{option.descricao}</span>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                {metodo === "mbway" ? (
                  <div className={cx(styles.field, styles.phoneField)}>
                    <div className={styles.float}>
                      <input
                        id="telemovel"
                        name="telemovel"
                        type="tel"
                        inputMode="numeric"
                        maxLength={9}
                        autoComplete="tel-national"
                        placeholder=" "
                        value={telemovel}
                        onChange={(e) => {
                          setTelemovel(e.target.value.replace(/\D/g, ""));
                          setError(null);
                        }}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy}
                        className={styles.inputNumber}
                      />
                      <label htmlFor="telemovel">Telemóvel MB WAY</label>
                    </div>
                  </div>
                ) : null}
                <FieldError id={errorId} message={error} />
              </>
            ) : null}

            {step === FIM && plano && pagamento?.metodo === "multibanco" && !pago && pagamento.multibanco ? (
              <div className={styles.doneSlide}>
                <span className={cx(styles.doneIcon, styles.waitIcon)} aria-hidden="true">
                  <LuReceipt />
                </span>
                <h2 ref={headingRef} tabIndex={-1} className={styles.doneTitle}>
                  Efetua o pagamento
                </h2>
                <p className={styles.slideLead}>
                Paga no multibanco ou no teu homebanking. Assim que o pagamento for efetuado, irá ser enviado um email para{" "}
                <strong>{email}</strong> para criar o acesso à plataforma.
                </p>
                <dl className={styles.mbDados}>
                  <div>
                    <dt>Entidade</dt>
                    <dd>{pagamento.multibanco.entidade}</dd>
                  </div>
                  <div>
                    <dt>Referência</dt>
                    <dd>{grupos3(pagamento.multibanco.referencia)}</dd>
                  </div>
                  {pagamento.multibanco.validade ? (
                    <div>
                      <dt>Pagar até</dt>
                      <dd>{pagamento.multibanco.validade}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>Valor</dt>
                    <dd>{formatPlanoPrice(pagamento.valor)}</dd>
                  </div>
                </dl>
                <p className={styles.notice} role="status">
                  Esta página atualiza-se sozinha quando o pagamento entrar.
                </p>
              </div>
            ) : null}

            {step === FIM && plano && (pago || !pagamento) ? (
              <div className={styles.doneSlide}>
                <span className={styles.doneIcon} aria-hidden="true">
                  <LuCheck />
                </span>
                <h2 ref={headingRef} tabIndex={-1} className={styles.doneTitle}>
                  Subscrição concluída
                </h2>
                <p className={styles.slideLead}>
                  Enviámos um convite para <strong>{email}</strong>. Abre o link do email para
                  escolher o email do administrador e entrar no TravelPlus.
                </p>
                <dl className={styles.recap}>
                  <div>
                    <dt>Plano</dt>
                    <dd>{plano.nome}</dd>
                  </div>
                  <div>
                    <dt>Duração</dt>
                    <dd>{DURACAO_LABELS[duracao]}</dd>
                  </div>
                  <div>
                    <dt>Valor</dt>
                    <dd>
                      {price !== null ? formatPlanoPrice(price) : "—"} {DURACAO_PERIOD_SUFFIX[duracao]}
                    </dd>
                  </div>
                  <div>
                    <dt>RNAVT</dt>
                    <dd>{rnavt}</dd>
                  </div>
                </dl>
                <a
                  href={PLATFORM_URL}
                  className={styles.primary}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Entrar na plataforma
                  <LuExternalLink aria-hidden="true" />
                  <span className={styles.visuallyHidden}> (abre num novo separador)</span>
                </a>
              </div>
            ) : null}
          </div>

          {!done && !aguardaMbway ? (
            <div className={styles.actions}>
              {step > PLANO ? (
                <button
                  type="button"
                  className={styles.prev}
                  onClick={() => go(step - 1)}
                  disabled={busy}
                >
                  Voltar
                </button>
              ) : null}
              <button type="submit" className={styles.next} disabled={busy} aria-busy={busy}>
                {busy ? (
                  <>
                    <LuLoaderCircle className={styles.spinner} aria-hidden="true" />
                    A verificar…
                  </>
                ) : (
                  <>
                    {submitLabel}
                    <LuArrowRight aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          ) : null}
        </form>
      </div>
    </div>
  );
}
