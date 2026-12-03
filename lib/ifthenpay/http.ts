/**
 * Pedidos HTTP ao ifthenpay, com limite de tempo para o formulário nunca
 * ficar à espera para sempre se a API não responder.
 */

const TIMEOUT_MS = 15_000;

export class IfthenpayError extends Error {
  constructor(
    message: string,
    /** Resposta crua do ifthenpay, para os logs do servidor. */
    readonly detalhe?: unknown,
  ) {
    super(message);
    this.name = "IfthenpayError";
  }
}

async function pedir<T>(url: string, init: RequestInit): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new IfthenpayError("Sem resposta do ifthenpay.", error);
  }

  const texto = await resposta.text();
  if (!resposta.ok) {
    throw new IfthenpayError(`O ifthenpay respondeu com HTTP ${resposta.status}.`, texto);
  }
  try {
    return JSON.parse(texto) as T;
  } catch {
    throw new IfthenpayError("Resposta do ifthenpay não é JSON.", texto);
  }
}

export function postJson<T>(url: string, corpo: unknown): Promise<T> {
  return pedir<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(corpo),
  });
}

export function getJson<T>(url: string): Promise<T> {
  return pedir<T>(url, { method: "GET", headers: { Accept: "application/json" } });
}
