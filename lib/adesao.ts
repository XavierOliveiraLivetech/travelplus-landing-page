/**
 * Serviço da adesão em passos (RNAVT → email → código → pagamento).
 *
 * RNAVT, email e código ainda são simulados (sem backend). O pagamento já
 * fala com a API do próprio site (app/api/pagamentos), que por sua vez usa
 * o ifthenpay. Na versão estática (GitHub Pages) não há servidor, por isso
 * o pagamento também é simulado aí.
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

export type AgenciaRnavt = {
  rnavt: string;
  nome: string;
  emails: string[];
};

export class AdesaoError extends Error {}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Procura a agência no Registo Nacional e devolve os emails registados. */
export async function procurarRnavt(rnavt: string): Promise<AgenciaRnavt> {
  await wait(700);
  if (/^0+$/.test(rnavt)) {
    throw new AdesaoError("Não encontrámos nenhuma agência com este RNAVT.");
  }
  const dominio = `agencia${rnavt}.pt`;
  return {
    rnavt,
    nome: `Agência de Viagens RNAVT ${rnavt}`,
    emails: [`geral@${dominio}`, `reservas@${dominio}`, `direcao@${dominio}`],
  };
}

/** Envia um código de 6 dígitos para o email escolhido. */
export async function enviarCodigo(email: string): Promise<void> {
  void email;
  await wait(600);
}

/** Confirma o código recebido por email. */
export async function confirmarCodigo(email: string, codigo: string): Promise<void> {
  void email;
  await wait(600);
  if (codigo === "000000") {
    throw new AdesaoError("O código não é válido. Confirme o email ou peça um novo código.");
  }
}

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

/** "geral@agencia.pt" → "ge•••@agencia.pt" (o email só é mostrado em parte). */
export function mascararEmail(email: string): string {
  const [local, dominio] = email.split("@");
  if (!dominio) return email;
  const visivel = local.slice(0, Math.min(2, local.length));
  return `${visivel}${"•".repeat(Math.max(3, local.length - visivel.length))}@${dominio}`;
}
