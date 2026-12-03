/**
 * POST /api/pagamentos — o formulário de adesão pede um pagamento.
 *
 * Recebe: { rnavt, email, plano, duracao, metodo: "multibanco" | "mbway", telemovel? }
 * Devolve: a encomenda criada (com a referência Multibanco, ou "pendente" no MB WAY).
 */

import { NextResponse } from "next/server";
import { criarPagamento, PagamentoError, type PedidoPagamento } from "@/lib/pagamentos/servico";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

export async function POST(request: Request) {
  let corpo: Record<string, unknown>;
  try {
    corpo = await request.json();
  } catch {
    return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  }

  const metodo = texto(corpo.metodo);
  const duracao = texto(corpo.duracao);
  if (metodo !== "multibanco" && metodo !== "mbway") {
    return NextResponse.json({ erro: "Método de pagamento inválido." }, { status: 400 });
  }
  if (duracao !== "mensal" && duracao !== "semestral" && duracao !== "anual") {
    return NextResponse.json({ erro: "Duração inválida." }, { status: 400 });
  }

  const pedido: PedidoPagamento = {
    rnavt: texto(corpo.rnavt),
    email: texto(corpo.email),
    plano: texto(corpo.plano),
    duracao,
    metodo,
    telemovel: texto(corpo.telemovel).replace(/\D/g, "") || undefined,
  };

  try {
    const pagamento = await criarPagamento(pedido);
    return NextResponse.json(pagamento, { status: 201 });
  } catch (error) {
    if (error instanceof PagamentoError) {
      return NextResponse.json({ erro: error.message }, { status: error.status });
    }
    console.error("[api/pagamentos]", error);
    return NextResponse.json({ erro: "Erro inesperado. Tente outra vez." }, { status: 500 });
  }
}
