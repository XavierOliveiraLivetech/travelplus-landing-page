/**
 * Regras do pagamento da adesão (só corre no servidor).
 *
 * As rotas da API (app/api/...) chamam estas funções; estas funções usam os
 * drivers do ifthenpay (lib/ifthenpay) e guardam o resultado (./store).
 */

import { randomBytes } from "node:crypto";
import { lerConfig, paraCentimos } from "@/lib/ifthenpay/config";
import { IfthenpayError } from "@/lib/ifthenpay/http";
import { criarReferenciaMultibanco } from "@/lib/ifthenpay/multibanco";
import {
  consultarEstadoMbway,
  iniciarPagamentoMbway,
  MBWAY_LIMITE_MS,
  telemovelValido,
} from "@/lib/ifthenpay/mbway";
import type { DadosCallback } from "@/lib/ifthenpay/callback";
import { simularEstadoMbway, simularInicioMbway, simularMultibanco } from "@/lib/ifthenpay/simulacao";
import { DURACAO_LABELS, PLANOS, type DuracaoSubscricao } from "@/lib/site-data";
import {
  atualizarEncomenda,
  guardarEncomenda,
  lerEncomenda,
  type Encomenda,
  type EstadoPagamento,
  type MetodoIfthenpay,
} from "./store";

/** Erro com uma mensagem que pode ser mostrada ao cliente. */
export class PagamentoError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export type PedidoPagamento = {
  rnavt: string;
  email: string;
  plano: string;
  duracao: DuracaoSubscricao;
  metodo: MetodoIfthenpay;
  telemovel?: string;
};

/** O que o browser pode ver de uma encomenda (sem chaves nem dados internos). */
export type PagamentoPublico = {
  orderId: string;
  metodo: MetodoIfthenpay;
  estado: EstadoPagamento;
  valor: number;
  multibanco?: { entidade: string; referencia: string; validade: string | null };
  /** MB WAY: até quando o cliente pode aceitar na app (ISO). */
  expiraEm?: string;
};

/** Número da encomenda: "TP" + 12 letras/algarismos (o ifthenpay aceita até 15). */
function novoOrderId(): string {
  return `TP${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString("hex").toUpperCase()}`.slice(0, 15);
}

function publico(encomenda: Encomenda): PagamentoPublico {
  return {
    orderId: encomenda.orderId,
    metodo: encomenda.metodo,
    estado: encomenda.estado,
    valor: encomenda.valor,
    multibanco: encomenda.multibanco,
    expiraEm:
      encomenda.metodo === "mbway"
        ? new Date(Date.parse(encomenda.criadaEm) + MBWAY_LIMITE_MS).toISOString()
        : undefined,
  };
}

/** Passo 1: o cliente carregou em "Concluir". Cria a encomenda e pede o pagamento ao ifthenpay. */
export async function criarPagamento(pedido: PedidoPagamento): Promise<PagamentoPublico> {
  // O preço vem SEMPRE da nossa tabela, nunca do browser (alguém podia mudá-lo para 0,01 €).
  const plano = PLANOS.find((p) => p.slug === pedido.plano && !p.requires_sales_contact);
  const valor = plano?.precos[pedido.duracao] ?? null;
  if (!plano || valor === null) throw new PagamentoError("Plano ou duração inválidos.");
  if (!/^\d{1,6}$/.test(pedido.rnavt)) throw new PagamentoError("RNAVT inválido.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pedido.email)) throw new PagamentoError("Email inválido.");
  if (pedido.metodo === "mbway" && !telemovelValido(pedido.telemovel ?? "")) {
    throw new PagamentoError("Indique um número de telemóvel português com 9 algarismos.");
  }

  const config = lerConfig();
  const orderId = novoOrderId();
  const descricao = `TravelPlus ${plano.nome} ${DURACAO_LABELS[pedido.duracao]} - RNAVT ${pedido.rnavt}`;

  const base: Omit<Encomenda, "requestId"> = {
    orderId,
    criadaEm: new Date().toISOString(),
    rnavt: pedido.rnavt,
    email: pedido.email,
    plano: plano.slug,
    duracao: pedido.duracao,
    valor,
    metodo: pedido.metodo,
    estado: "pendente",
  };

  let encomenda: Encomenda;
  try {
    if (pedido.metodo === "multibanco") {
      const ref = config.simulacao
        ? simularMultibanco(orderId, valor, config.mbExpiryDays)
        : await criarReferenciaMultibanco({
            mbKey: config.mbKey,
            orderId,
            valor,
            descricao,
            diasValidade: config.mbExpiryDays,
          });
      encomenda = {
        ...base,
        requestId: ref.requestId,
        multibanco: { entidade: ref.entidade, referencia: ref.referencia, validade: ref.validade },
      };
    } else {
      const telemovel = pedido.telemovel!;
      const { requestId } = config.simulacao
        ? simularInicioMbway(orderId, telemovel)
        : await iniciarPagamentoMbway({
            mbWayKey: config.mbWayKey,
            orderId,
            valor,
            telemovel,
            email: pedido.email,
            descricao,
          });
      encomenda = { ...base, requestId, telemovel };
    }
  } catch (error) {
    console.error("[pagamentos] ifthenpay falhou", error instanceof IfthenpayError ? error.detalhe : error);
    const mensagem =
      error instanceof IfthenpayError && pedido.metodo === "mbway" && !error.message.startsWith("MB WAY recusado")
        ? error.message
        : "Não foi possível criar o pagamento. Tente outra vez daqui a pouco.";
    throw new PagamentoError(mensagem, 502);
  }

  await guardarEncomenda(encomenda);
  return publico(encomenda);
}

/** Passo 2: o browser pergunta "já está pago?" de poucos em poucos segundos. */
export async function obterPagamento(orderId: string): Promise<PagamentoPublico | null> {
  const encomenda = await lerEncomenda(orderId);
  if (!encomenda) return null;
  if (encomenda.metodo !== "mbway" || encomenda.estado !== "pendente") return publico(encomenda);

  // MB WAY ainda pendente: perguntamos ao ifthenpay (caso o callback ainda não tenha chegado).
  const config = lerConfig();
  let estado: EstadoPagamento = "pendente";
  try {
    estado = config.simulacao
      ? simularEstadoMbway(encomenda.requestId)
      : await consultarEstadoMbway(config.mbWayKey, encomenda.requestId);
  } catch (error) {
    console.error("[pagamentos] estado MB WAY falhou", error instanceof IfthenpayError ? error.detalhe : error);
  }

  // Margem de 30 s além dos 4 minutos, para o ifthenpay ter tempo de responder.
  const passouDoLimite = Date.now() - Date.parse(encomenda.criadaEm) > MBWAY_LIMITE_MS + 30_000;
  if (estado === "pendente" && passouDoLimite) estado = "expirado";

  if (estado === "pago") {
    return publico(await marcarComoPaga(encomenda, new Date().toISOString()));
  }
  if (estado !== "pendente") {
    return publico((await atualizarEncomenda(orderId, { estado })) ?? encomenda);
  }
  return publico(encomenda);
}

export type ResultadoConfirmacao =
  | { ok: true; encomenda: Encomenda }
  | { ok: false; status: number; motivo: string };

/** Passo 3: o ifthenpay chamou o callback a dizer que o cliente pagou. */
export async function confirmarPagamento(dados: DadosCallback): Promise<ResultadoConfirmacao> {
  const encomenda = await lerEncomenda(dados.orderId);
  if (!encomenda) return { ok: false, status: 404, motivo: "encomenda desconhecida" };

  // O valor pago tem de ser igual ao valor da encomenda.
  if (paraCentimos(dados.valor) !== paraCentimos(encomenda.valor)) {
    return { ok: false, status: 400, motivo: `valor diferente (${dados.valor} ≠ ${encomenda.valor})` };
  }

  // O ifthenpay pode repetir o mesmo aviso: se já está paga, não fazemos nada outra vez.
  if (encomenda.estado === "pago") return { ok: true, encomenda };

  return { ok: true, encomenda: await marcarComoPaga(encomenda, dados.dataPagamento ?? new Date().toISOString()) };
}

async function marcarComoPaga(encomenda: Encomenda, pagaEm: string): Promise<Encomenda> {
  if (encomenda.estado === "pago") return encomenda;
  const paga = (await atualizarEncomenda(encomenda.orderId, { estado: "pago", pagaEm })) ?? encomenda;
  await aoConfirmarPagamento(paga);
  return paga;
}

/**
 * O que acontece quando o dinheiro entra.
 *
 * TODO (backend TravelPlus): criar a conta da agência, ativar a subscrição
 * e enviar o email com o link para definir a palavra-passe.
 */
async function aoConfirmarPagamento(encomenda: Encomenda): Promise<void> {
  console.info(
    `[pagamentos] PAGO ${encomenda.orderId} · ${encomenda.metodo} · ${encomenda.valor.toFixed(2)} € · RNAVT ${encomenda.rnavt}`,
  );
}
