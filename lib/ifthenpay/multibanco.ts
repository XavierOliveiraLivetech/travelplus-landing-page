/**
 * Driver Multibanco (referências dinâmicas).
 *
 * Pede ao ifthenpay uma referência nova para uma encomenda. O cliente paga
 * no multibanco ou no homebanking com Entidade + Referência + Valor. Quando
 * paga, o ifthenpay avisa-nos pelo callback (ver ./callback.ts).
 *
 * API: POST https://api.ifthenpay.com/multibanco/reference/init
 */

import { IFTHENPAY_API, formatarValor } from "./config";
import { IfthenpayError, postJson } from "./http";

export type PedidoMultibanco = {
  mbKey: string;
  /** O nosso número da encomenda (até 15 caracteres). */
  orderId: string;
  /** Valor em euros. */
  valor: number;
  /** Texto curto que aparece no backoffice do ifthenpay. */
  descricao?: string;
  /** Dias de validade da referência (0 a 365). */
  diasValidade?: number;
};

export type ReferenciaMultibanco = {
  entidade: string;
  referencia: string;
  /** Valor em euros, como texto "49.00". */
  valor: string;
  /** Identificador do pedido no ifthenpay. */
  requestId: string;
  /** Data limite como o ifthenpay a devolve (ex.: "06-12-2026"), ou null. */
  validade: string | null;
};

/** Resposta da API, tal como o ifthenpay a envia (nomes com maiúscula). */
type RespostaApi = {
  Status: string;
  Message: string;
  Amount: string;
  Entity: string;
  Reference: string;
  OrderId: string;
  RequestId: string;
  ExpiryDate: string;
};

export async function criarReferenciaMultibanco(pedido: PedidoMultibanco): Promise<ReferenciaMultibanco> {
  const resposta = await postJson<RespostaApi>(`${IFTHENPAY_API}/multibanco/reference/init`, {
    mbKey: pedido.mbKey,
    orderId: pedido.orderId,
    amount: formatarValor(pedido.valor),
    description: pedido.descricao?.slice(0, 200),
    expiryDays: pedido.diasValidade !== undefined ? String(pedido.diasValidade) : undefined,
  });

  // "0" = referência criada. Qualquer outro valor é um erro (a razão vem em Message).
  if (resposta.Status !== "0") {
    throw new IfthenpayError(`Multibanco recusado: ${resposta.Message}`, resposta);
  }

  return {
    entidade: resposta.Entity,
    referencia: resposta.Reference,
    valor: resposta.Amount,
    requestId: resposta.RequestId,
    validade: resposta.ExpiryDate || null,
  };
}

/** "123456789" → "123 456 789", como aparece no multibanco. */
export function formatarReferencia(referencia: string): string {
  return referencia.replace(/\s/g, "").replace(/(\d{3})(?=\d)/g, "$1 ");
}
