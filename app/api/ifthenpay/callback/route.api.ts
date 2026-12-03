/**
 * GET /api/ifthenpay/callback — o ifthenpay avisa-nos que um pagamento entrou.
 *
 * Responder 200 = "recebido, obrigado". Qualquer outro código faz o
 * ifthenpay tentar outra vez mais tarde, o que é o que queremos quando
 * algo correu mal do nosso lado.
 */

import { lerConfig } from "@/lib/ifthenpay/config";
import { validarCallback } from "@/lib/ifthenpay/callback";
import { confirmarPagamento } from "@/lib/pagamentos/servico";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resposta(status: number, texto: string) {
  return new Response(texto, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const config = lerConfig();

  // 1. Veio mesmo do ifthenpay? (a chave anti-phishing tem de ser a nossa)
  const validacao = validarCallback(params, config.antiPhishingKey || "simulacao");
  if (!validacao.ok) {
    console.warn(`[callback] recusado: ${validacao.motivo}`);
    return resposta(validacao.motivo === "chave_invalida" ? 403 : 400, "Pedido inválido");
  }

  // 2. Marcar a encomenda como paga (confere também o valor).
  const resultado = await confirmarPagamento(validacao.dados);
  if (!resultado.ok) {
    console.warn(`[callback] ${validacao.dados.orderId}: ${resultado.motivo}`);
    return resposta(resultado.status, "Não processado");
  }

  // 3. Tudo certo: 200 para o ifthenpay não voltar a enviar.
  return resposta(200, "OK");
}
