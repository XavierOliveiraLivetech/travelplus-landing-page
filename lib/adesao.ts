/**
 * Serviço da adesão em passos (RNAVT → email → código → pagamento).
 *
 * Validação da agência (RNAVT, email e código) e registo do pedido: API do
 * TravelPlus (/api/adesao). Os emails só chegam mascarados: escolhe-se um pelo
 * id. A API devolve um token que identifica a adesão nos passos seguintes
 * (guardado só nesta aba). Endereço: NEXT_PUBLIC_TRAVELPLUS_API_URL (por
 * omissão https://app.travelplus.pt).
 *
 * Pagamento: API do próprio site (app/api/pagamentos), que usa o ifthenpay.
 * Na versão estática (sem servidor) o pagamento é simulado.
 */

import type { DuracaoSubscricao } from "@/lib/site-data";
import type { PagamentoPublico } from "@/lib/pagamentos/servico";

export type MetodoPagamento = "mbway" | "multibanco";
export type Pagamento = PagamentoPublico;

export const METODOS_PAGAMENTO: {
  id: MetodoPagamento;
  label: string;
  descricao: string;
}[] = [
  { id: "mbway", label: "MB WAY", descricao: "Efetue o pagamento na app do MB WAY no seu telemóvel." },
  { id: "multibanco", label: "Referência Multibanco", descricao: "Efetue o pagamento no multibanco ou no homebanking." },
];

const API_BASE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/pagamentos`;
const DEMO = process.env.NEXT_PUBLIC_PAGAMENTOS_DEMO === "true";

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

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
    throw new AdesaoError("Não foi possível contactar o TravelPlus. Verifique a ligação e tente outra vez.");
  }

  const json = (await resposta.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!resposta.ok || json === null) {
    // O limite de pedidos do Laravel responde «Too Many Attempts.» em inglês: traduz e diz quanto esperar.
    if (resposta.status === 429 && (!json?.message || /too many attempts/i.test(json.message))) {
      throw new AdesaoError(mensagemLimite(resposta.headers.get("Retry-After")));
    }
    throw new AdesaoError(json?.message ?? "Não foi possível continuar. Tente daqui a pouco ou fale connosco.");
  }
  return json;
}

/** "Retry-After: 312" → "… Tente outra vez daqui a 6 minutos." */
function mensagemLimite(retryAfter: string | null): string {
  const segundos = Number(retryAfter);
  const base = "Foram feitos demasiados pedidos seguidos.";
  if (!Number.isFinite(segundos) || segundos <= 0) return `${base} Aguarde um pouco e tente outra vez.`;
  if (segundos < 60) return `${base} Tente outra vez daqui a ${Math.ceil(segundos)} segundos.`;
  const minutos = Math.ceil(segundos / 60);
  return `${base} Tente outra vez daqui a ${minutos} ${minutos === 1 ? "minuto" : "minutos"}.`;
}

/** Procura a agência no Registo Nacional e devolve os emails registados (mascarados). */
export async function procurarRnavt(rnavt: string): Promise<AgenciaRnavt> {
  const r = await api<{ token: string; rnavt: string; nome: string; emails: EmailRnavt[] }>("rnavt", { rnavt });
  guardarToken(r.token);
  if (r.emails.length === 0) {
    throw new AdesaoError(
      "Não há nenhum email registado para esta agência no Registo Nacional. Fale connosco para concluir a adesão.",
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

/** Regista na adesão (lead) o plano, a duração e o método escolhidos, antes de pedir o pagamento. */
export async function registarPedido(dados: {
  plano: string;
  duracao: string;
  metodo: MetodoPagamento;
}): Promise<void> {
  await api("pedido", { token: lerToken(), ...dados });
}

// ---------- Pagamento: API do próprio site (ifthenpay) ----------

async function lerResposta(resposta: Response): Promise<Pagamento> {
  const corpo = (await resposta.json().catch(() => null)) as (Pagamento & { erro?: string }) | null;
  if (!resposta.ok || !corpo) {
    throw new AdesaoError(corpo?.erro ?? "Não foi possível falar com o servidor de pagamentos.");
  }
  return corpo;
}

/** Pede o pagamento: devolve a referência Multibanco ou o pedido MB WAY pendente. */
export async function criarPagamento(dados: {
  rnavt: string;
  email: string;
  plano: string;
  duracao: DuracaoSubscricao;
  metodo: MetodoPagamento;
  telemovel?: string;
  valor: number;
}): Promise<Pagamento> {
  if (DEMO) return demoCriar(dados.metodo, dados.valor);
  const { valor: _valor, ...pedido } = dados; // o servidor calcula o valor sozinho
  void _valor;
  const resposta = await fetch(API_BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(pedido),
  });
  return lerResposta(resposta);
}

/** Pergunta se o pagamento já entrou. */
export async function consultarPagamento(orderId: string): Promise<Pagamento> {
  if (DEMO) return demoConsultar(orderId);
  const resposta = await fetch(`${API_BASE}/${encodeURIComponent(orderId)}`, { cache: "no-store" });
  return lerResposta(resposta);
}

// ---------- Versão estática (sem servidor): pagamento a fingir ----------

const demo = new Map<string, { pagamento: Pagamento; criado: number }>();

async function demoCriar(metodo: MetodoPagamento, valor: number): Promise<Pagamento> {
  await wait(900);
  const orderId = `TPDEMO${Date.now().toString(36).toUpperCase()}`.slice(0, 15);
  const pagamento: Pagamento =
    metodo === "multibanco"
      ? {
          orderId,
          metodo,
          estado: "pendente",
          valor,
          multibanco: { entidade: "99999", referencia: "123456789", validade: null },
        }
      : { orderId, metodo, estado: "pendente", valor, expiraEm: new Date(Date.now() + 240_000).toISOString() };
  demo.set(orderId, { pagamento, criado: Date.now() });
  return pagamento;
}

async function demoConsultar(orderId: string): Promise<Pagamento> {
  const item = demo.get(orderId);
  if (!item) throw new AdesaoError("Pagamento não encontrado.");
  if (item.pagamento.metodo === "mbway" && Date.now() - item.criado > 6000) {
    item.pagamento = { ...item.pagamento, estado: "pago" };
  }
  return item.pagamento;
}
