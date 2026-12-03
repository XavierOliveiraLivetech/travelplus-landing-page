/**
 * GET /api/pagamentos/TP123… — o formulário pergunta se o pagamento já entrou.
 *
 * Usado sobretudo no MB WAY, enquanto o cliente aceita na app.
 */

import { NextResponse } from "next/server";
import { obterPagamento } from "@/lib/pagamentos/servico";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  if (!/^TP[A-Z0-9]{1,13}$/.test(orderId)) {
    return NextResponse.json({ erro: "Encomenda inválida." }, { status: 400 });
  }

  const pagamento = await obterPagamento(orderId);
  if (!pagamento) {
    return NextResponse.json({ erro: "Encomenda não encontrada." }, { status: 404 });
  }
  return NextResponse.json(pagamento, { headers: { "Cache-Control": "no-store" } });
}
