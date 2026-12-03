/**
 * Driver MB WAY.
 *
 * 1. Enviamos ao ifthenpay o número de telemóvel e o valor.
 * 2. O cliente recebe uma notificação na app MB WAY e tem 4 minutos para aceitar.
 * 3. Sabemos se pagou de duas formas: o callback (ver ./callback.ts) ou
 *    perguntando o estado com `consultarEstadoMbway`.
 *
 * API: POST https://api.ifthenpay.com/spg/payment/mbway
 *      GET  https://api.ifthenpay.com/spg/payment/mbway/status
 */

import { IFTHENPAY_API, formatarValor } from "./config";
import { IfthenpayError, getJson, postJson } from "./http";

/** Tempo que o cliente tem para aceitar na app (definido pelo MB WAY). */
export const MBWAY_LIMITE_MS = 4 * 60 * 1000;

export type PedidoMbway = {
  mbWayKey: string;
  /** O nosso número da encomenda (até 15 caracteres). */
  orderId: string;
  /** Valor em euros. */
  valor: number;
  /** Telemóvel português com 9 algarismos (ex.: "912345678"). */
  telemovel: string;
  email?: string;
  /** Texto que o cliente vê na app MB WAY (até 100 caracteres). */
  descricao?: string;
};

export type EstadoMbway = "pendente" | "pago" | "recusado" | "expirado";

type RespostaInicio = {
  Status: string;
  Message: string;
  Amount: string;
  OrderId: string;
  RequestId: string;
};

type RespostaEstado = {
  Status: string;
  Message: string;
  RequestId: string;
  CreatedAt: string;
  UpdateAt: string;
};

/** Códigos que a API devolve ao iniciar o pedido. */
const ERROS_INICIO: Record<string, string> = {
  "100": "O pedido MB WAY não foi concluído. Tente outra vez.",
  "122": "O MB WAY recusou o pedido. Confirme o número ou use outro método.",
  "999": "O MB WAY não está disponível de momento. Tente outra vez.",
  "-1": "Chave MB WAY inválida (erro de configuração).",
};

/** Só números portugueses (9 algarismos a começar por 9). */
export function telemovelValido(telemovel: string): boolean {
  return /^9\d{8}$/.test(telemovel);
}

/** Envia o pedido de pagamento para a app MB WAY do cliente. Devolve o requestId. */
export async function iniciarPagamentoMbway(pedido: PedidoMbway): Promise<{ requestId: string }> {
  if (!telemovelValido(pedido.telemovel)) {
    throw new IfthenpayError("Número de telemóvel inválido.");
  }

  const resposta = await postJson<RespostaInicio>(`${IFTHENPAY_API}/spg/payment/mbway`, {
    mbWayKey: pedido.mbWayKey,
    orderId: pedido.orderId,
    amount: formatarValor(pedido.valor),
    // O ifthenpay quer "indicativo#número".
    mobileNumber: `351#${pedido.telemovel}`,
    email: pedido.email,
    description: pedido.descricao?.slice(0, 100),
  });

  // "000" = pedido enviado para a app. Ainda NÃO quer dizer que está pago.
  if (resposta.Status !== "000") {
    throw new IfthenpayError(
      ERROS_INICIO[resposta.Status] ?? `MB WAY recusado: ${resposta.Message}`,
      resposta,
    );
  }
  return { requestId: resposta.RequestId };
}

/** Pergunta ao ifthenpay em que estado está um pedido MB WAY. */
export async function consultarEstadoMbway(mbWayKey: string, requestId: string): Promise<EstadoMbway> {
  const query = new URLSearchParams({ mbWayKey, requestId });
  const resposta = await getJson<RespostaEstado>(`${IFTHENPAY_API}/spg/payment/mbway/status?${query}`);

  switch (resposta.Status) {
    case "000":
      return "pago";
    case "123":
      return "pendente"; // ainda à espera que o cliente aceite
    case "020":
    case "122":
      return "recusado"; // o cliente recusou, ou o banco recusou
    case "101":
      return "expirado"; // passaram os 4 minutos
    default:
      throw new IfthenpayError(`Estado MB WAY desconhecido: ${resposta.Status}`, resposta);
  }
}
