/**
 * Callback do ifthenpay.
 *
 * Quando um cliente paga (Multibanco ou MB WAY), o ifthenpay chama um
 * endereço nosso com um pedido GET, por exemplo:
 *
 *   https://travelplus.pt/api/ifthenpay/callback?key=SEGREDO&orderId=TP123&amount=49.00&...
 *
 * Este ficheiro lê esses parâmetros e verifica que o pedido veio mesmo do
 * ifthenpay (a "anti-phishing key" tem de ser a nossa). Se respondermos
 * HTTP 200, o ifthenpay dá o aviso como entregue; com qualquer outro
 * código volta a tentar (8 vezes de 5 em 5 minutos, depois de hora a hora,
 * até 13 tentativas).
 *
 * Endereço a registar no ifthenpay (um para cada método):
 *   .../api/ifthenpay/callback?key=[ANTI_PHISHING_KEY]&orderId=[ORDER_ID]&amount=[AMOUNT]&requestId=[REQUEST_ID]&entity=[ENTITY]&reference=[REFERENCE]&payment_datetime=[PAYMENT_DATETIME]
 */

import { timingSafeEqual } from "node:crypto";

export type DadosCallback = {
  orderId: string;
  /** Valor pago, como texto ("49.00"). */
  valor: string;
  requestId: string | null;
  entidade: string | null;
  referencia: string | null;
  /** Data do pagamento como o ifthenpay a envia ("03-01-2026 15:15:16"). */
  dataPagamento: string | null;
};

export type ResultadoCallback =
  | { ok: true; dados: DadosCallback }
  | { ok: false; motivo: "chave_invalida" | "parametros_em_falta" };

/** Compara dois segredos sem revelar, pelo tempo de resposta, quantas letras acertaram. */
function segredoIgual(recebido: string, esperado: string): boolean {
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** O primeiro parâmetro que existir (o ifthenpay usa nomes diferentes conforme o método). */
function ler(params: URLSearchParams, ...nomes: string[]): string | null {
  for (const nome of nomes) {
    const valor = params.get(nome);
    if (valor) return valor;
  }
  return null;
}

export function validarCallback(params: URLSearchParams, antiPhishingKey: string): ResultadoCallback {
  const chave = ler(params, "key", "apk", "anti_phishing_key");
  if (!chave || !segredoIgual(chave, antiPhishingKey)) {
    return { ok: false, motivo: "chave_invalida" };
  }

  const orderId = ler(params, "orderId", "oid", "order_id", "id");
  const valor = ler(params, "amount", "val");
  if (!orderId || !valor) {
    return { ok: false, motivo: "parametros_em_falta" };
  }

  return {
    ok: true,
    dados: {
      orderId,
      valor,
      requestId: ler(params, "requestId", "tid"),
      entidade: ler(params, "entity"),
      referencia: ler(params, "reference", "ref"),
      dataPagamento: ler(params, "payment_datetime"),
    },
  };
}
