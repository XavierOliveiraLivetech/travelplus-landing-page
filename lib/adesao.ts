/**
 * Serviço da adesão em passos (RNAVT → email → código → pagamento).
 *
 * Validação da agência (RNAVT, email e código) e registo do pedido: API do
 * TravelPlus (/api/adesao). Os emails só chegam mascarados: escolhe-se um pelo
 * id. A API devolve um token que identifica a adesão nos passos seguintes
 * (guardado só nesta aba). Endereço: NEXT_PUBLIC_TRAVELPLUS_API_URL (por
 * omissão https://app.travelplus.pt).
 *
 * Pagamento: também pela API do TravelPlus (/api/adesao/pagamento), na conta
 * IfthenPay da TravelPlus. Pago → o TravelPlus cria a agência e envia o convite
 * para o email validado. O site fica estático: não guarda chaves nem pagamentos.
 */

import type { DuracaoSubscricao } from "@/lib/site-data";

export type MetodoPagamento = "mbway" | "multibanco";

export type EstadoPagamento = "pendente" | "pago" | "recusado" | "expirado";

export type Pagamento = {
  orderId: string;
  metodo: MetodoPagamento;
  estado: EstadoPagamento;
  valor: number;
  multibanco?: { entidade: string; referencia: string; validade: string | null };
  /** MB WAY: até quando o cliente pode aceitar na app (ISO). */
  expiraEm?: string;
  /** MB WAY: telemóvel mascarado ("••• ••• 678"). */
  telemovel?: string;
  /** Recusado / expirado: porquê. */
  motivo?: string;
};

export const METODOS_PAGAMENTO: {
  id: MetodoPagamento;
  label: string;
  descricao: string;
}[] = [
  { id: "mbway", label: "MB WAY", descricao: "Efetua o pagamento na app do MB WAY no teu telemóvel." },
  { id: "multibanco", label: "Referência Multibanco", descricao: "Efetua o pagamento no multibanco ou no teu homebanking." },
];

export type EmailRnavt = {
  id: number;
  /** Já mascarado pela API ("ge•••@agencia.pt"). */
  email: string;
};

export type AgenciaRnavt = {
  rnavt: string;
  nome: string;
  emails: EmailRnavt[];
};

export class AdesaoError extends Error {}

// ---------- Validação da agência: API do TravelPlus (/api/adesao) ----------

const API_URL = (process.env.NEXT_PUBLIC_TRAVELPLUS_API_URL || "https://app.travelplus.pt").replace(/\/+$/, "");
const TOKEN_KEY = "travelplus-adesao-token";

let tokenEmMemoria: string | null = null;

function guardarToken(token: string) {
  tokenEmMemoria = token;
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Sem sessionStorage (navegação privada): fica só em memória.
  }
}

function lerToken(): string {
  if (tokenEmMemoria) return tokenEmMemoria;
  try {
    tokenEmMemoria = window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    tokenEmMemoria = null;
  }
  return tokenEmMemoria ?? "";
}

async function api<T>(caminho: string, dados: Record<string, unknown>): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}/api/adesao/${caminho}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(dados),
    });
  } catch {
    throw new AdesaoError("Não foi possível contactar o TravelPlus. Verifica a ligação e tenta outra vez.");
  }

  const json = (await resposta.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!resposta.ok || json === null) {
    // O limite de pedidos do Laravel responde «Too Many Attempts.» em inglês: traduz e diz quanto esperar.
    if (resposta.status === 429 && (!json?.message || /too many attempts/i.test(json.message))) {
      throw new AdesaoError(mensagemLimite(resposta.headers.get("Retry-After")));
    }
    throw new AdesaoError(json?.message ?? "Não foi possível continuar. Tenta daqui a pouco ou fala connosco.");
  }
  return json;
}

/** "Retry-After: 312" → "… Tenta outra vez daqui a 6 minutos." */
function mensagemLimite(retryAfter: string | null): string {
  const segundos = Number(retryAfter);
  const base = "Foram feitos demasiados pedidos seguidos.";
  if (!Number.isFinite(segundos) || segundos <= 0) return `${base} Aguarda um pouco e tenta outra vez.`;
  if (segundos < 60) return `${base} Tenta outra vez daqui a ${Math.ceil(segundos)} segundos.`;
  const minutos = Math.ceil(segundos / 60);
  return `${base} Tenta outra vez daqui a ${minutos} ${minutos === 1 ? "minuto" : "minutos"}.`;
}

/** Procura a agência no Registo Nacional e devolve os emails registados (mascarados). */
export async function procurarRnavt(rnavt: string): Promise<AgenciaRnavt> {
  const r = await api<{ token: string; rnavt: string; nome: string; emails: EmailRnavt[] }>("rnavt", { rnavt });
  guardarToken(r.token);
  if (r.emails.length === 0) {
    throw new AdesaoError(
      "Não há nenhum email registado para esta agência no Registo Nacional. Fala connosco para concluir a adesão.",
    );
  }
  return { rnavt: r.rnavt, nome: r.nome, emails: r.emails };
}

/** Envia um código de 6 dígitos para o email escolhido (pelo id). */
export async function enviarCodigo(emailId: number): Promise<void> {
  await api("codigo", { token: lerToken(), email: emailId });
}

/** Confirma o código recebido por email. */
export async function confirmarCodigo(codigo: string): Promise<void> {
  await api("codigo/confirmar", { token: lerToken(), codigo });
}

/**
 * Pede o pagamento ao TravelPlus, que regista o pedido na adesão e usa a conta IfthenPay da
 * TravelPlus: devolve a referência Multibanco ou o pedido MB WAY pendente. O valor é o do plano no
 * backend (não vai do browser).
 */
export async function criarPagamento(dados: {
  plano: string;
  duracao: DuracaoSubscricao;
  metodo: MetodoPagamento;
  telemovel?: string;
}): Promise<Pagamento> {
  return api<Pagamento>("pagamento", { token: lerToken(), ...dados });
}

/** Pergunta se o pagamento já entrou (no MB WAY o backend pergunta também à IfthenPay). */
export async function consultarPagamento(orderId: string): Promise<Pagamento> {
  return api<Pagamento>("pagamento/estado", { token: lerToken(), pagamento: orderId });
}
