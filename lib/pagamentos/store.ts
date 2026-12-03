/**
 * Onde guardamos as encomendas de adesão e o estado do pagamento.
 *
 * ⚠️ PROVISÓRIO: guarda tudo na memória do servidor. Se o servidor
 * reiniciar, perde-se tudo. Antes de ir para produção, trocar o corpo
 * destas 3 funções por chamadas à base de dados ou à API do backend
 * TravelPlus — o resto do código não precisa de mudar.
 */

import type { DuracaoSubscricao } from "@/lib/site-data";

export type MetodoIfthenpay = "multibanco" | "mbway";
export type EstadoPagamento = "pendente" | "pago" | "recusado" | "expirado";

export type Encomenda = {
  orderId: string;
  criadaEm: string;
  rnavt: string;
  email: string;
  plano: string;
  duracao: DuracaoSubscricao;
  /** Valor em euros calculado no servidor (nunca confiar no valor do browser). */
  valor: number;
  metodo: MetodoIfthenpay;
  estado: EstadoPagamento;
  /** Identificador do pedido no ifthenpay. */
  requestId: string;
  telemovel?: string;
  multibanco?: { entidade: string; referencia: string; validade: string | null };
  pagaEm?: string;
};

// Guardado no globalThis para sobreviver aos recarregamentos do `next dev`.
const globalStore = globalThis as typeof globalThis & { __encomendasTravelPlus?: Map<string, Encomenda> };
const encomendas = (globalStore.__encomendasTravelPlus ??= new Map<string, Encomenda>());

export async function guardarEncomenda(encomenda: Encomenda): Promise<void> {
  encomendas.set(encomenda.orderId, encomenda);
}

export async function lerEncomenda(orderId: string): Promise<Encomenda | null> {
  return encomendas.get(orderId) ?? null;
}

export async function atualizarEncomenda(
  orderId: string,
  alteracoes: Partial<Encomenda>,
): Promise<Encomenda | null> {
  const atual = encomendas.get(orderId);
  if (!atual) return null;
  const nova = { ...atual, ...alteracoes };
  encomendas.set(orderId, nova);
  return nova;
}
