/**
 * Modo simulação: respostas a fingir com o mesmo formato dos drivers reais.
 *
 * Usado quando ainda não há chaves do ifthenpay (desenvolvimento). Assim o
 * formulário pode ser testado de ponta a ponta sem pagar nada.
 * - Multibanco: devolve uma referência inventada (entidade 99999).
 * - MB WAY: fica "pendente" e passa a "pago" ao fim de 8 segundos.
 *   Os números 910000000 a 910000009 são recusados, para testar esse caso.
 */

import type { ReferenciaMultibanco } from "./multibanco";
import type { EstadoMbway } from "./mbway";
import { formatarValor } from "./config";

const SEGUNDOS_ATE_PAGAR = 8;
const inicios = new Map<string, { quando: number; recusar: boolean }>();

export function simularMultibanco(orderId: string, valor: number, dias: number): ReferenciaMultibanco {
  const numeros = orderId.replace(/\D/g, "").padEnd(9, "7").slice(-9);
  const validade = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
  return {
    entidade: "99999",
    referencia: numeros,
    valor: formatarValor(valor),
    requestId: `SIM-${orderId}`,
    validade: validade.toLocaleDateString("pt-PT").replace(/\//g, "-"),
  };
}

export function simularInicioMbway(orderId: string, telemovel: string): { requestId: string } {
  const requestId = `SIM-${orderId}`;
  inicios.set(requestId, { quando: Date.now(), recusar: telemovel.startsWith("91000000") });
  return { requestId };
}

export function simularEstadoMbway(requestId: string): EstadoMbway {
  const inicio = inicios.get(requestId);
  if (!inicio) return "expirado";
  if (Date.now() - inicio.quando < SEGUNDOS_ATE_PAGAR * 1000) return "pendente";
  return inicio.recusar ? "recusado" : "pago";
}
