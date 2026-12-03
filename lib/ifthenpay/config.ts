/**
 * Configuração do ifthenpay (só corre no servidor).
 *
 * As chaves são dadas pelo ifthenpay quando o contrato é ativado e ficam
 * em variáveis de ambiente (.env.local em desenvolvimento, painel do
 * servidor em produção). Nunca vão para o browser: nenhuma começa por
 * NEXT_PUBLIC_.
 */

export const IFTHENPAY_API = "https://api.ifthenpay.com";

/** Quantos dias a referência Multibanco fica válida (0 = só até às 23:59 de hoje). */
const DIAS_MB_PADRAO = 3;

export type IfthenpayConfig = {
  /** Chave Multibanco (formato AAA-000000), para referências dinâmicas. */
  mbKey: string;
  /** Chave MB WAY (formato AAA-000000). */
  mbWayKey: string;
  /** Palavra secreta que o ifthenpay devolve em cada callback. */
  antiPhishingKey: string;
  /** Dias de validade das referências Multibanco. */
  mbExpiryDays: number;
  /**
   * Sem chaves configuradas, os pagamentos são simulados: dá para testar o
   * formulário em desenvolvimento sem contrato com o ifthenpay.
   */
  simulacao: boolean;
};

export function lerConfig(): IfthenpayConfig {
  const mbKey = process.env.IFTHENPAY_MB_KEY?.trim() ?? "";
  const mbWayKey = process.env.IFTHENPAY_MBWAY_KEY?.trim() ?? "";
  const antiPhishingKey = process.env.IFTHENPAY_ANTI_PHISHING_KEY?.trim() ?? "";
  const dias = Number.parseInt(process.env.IFTHENPAY_MB_EXPIRY_DAYS ?? "", 10);

  const semChaves = !mbKey || !mbWayKey || !antiPhishingKey;
  const simulacao = process.env.IFTHENPAY_SIMULACAO === "true" || semChaves;

  if (simulacao && process.env.NODE_ENV === "production" && process.env.IFTHENPAY_SIMULACAO !== "true") {
    // Em produção, faltar uma chave é um erro de configuração: não queremos
    // "vender" subscrições com pagamentos a fingir.
    throw new Error(
      "ifthenpay: faltam IFTHENPAY_MB_KEY, IFTHENPAY_MBWAY_KEY ou IFTHENPAY_ANTI_PHISHING_KEY.",
    );
  }

  return {
    mbKey,
    mbWayKey,
    antiPhishingKey,
    mbExpiryDays: Number.isFinite(dias) && dias >= 0 && dias <= 365 ? dias : DIAS_MB_PADRAO,
    simulacao,
  };
}

/** 49 → "49.00" — o ifthenpay quer o valor com 2 casas decimais e ponto. */
export function formatarValor(euros: number): string {
  return euros.toFixed(2);
}

/** "49.00", "49", "49,00" → 4900 (cêntimos), para comparar valores sem erros de arredondamento. */
export function paraCentimos(valor: string | number): number {
  const numero = typeof valor === "number" ? valor : Number.parseFloat(valor.replace(",", "."));
  return Number.isFinite(numero) ? Math.round(numero * 100) : Number.NaN;
}
