/**
 * Serviço da adesão em passos (RNAVT → email → código → pedido), pela API do TravelPlus
 * (/api/adesao). Os emails só chegam mascarados: escolhe-se um pelo id. A API devolve um
 * token que identifica a adesão nos passos seguintes (guardado só nesta aba).
 *
 * Endereço da API: NEXT_PUBLIC_TRAVELPLUS_API_URL (por omissão https://app.travelplus.pt).
 */

export type MetodoPagamento = "cartao" | "mbway" | "multibanco" | "debito_direto";

export const METODOS_PAGAMENTO: {
  id: MetodoPagamento;
  label: string;
  descricao: string;
}[] = [
  { id: "cartao", label: "Cartão de crédito ou débito", descricao: "Visa, Mastercard e American Express." },
  { id: "mbway", label: "MB WAY", descricao: "Confirmação imediata no telemóvel." },
  { id: "multibanco", label: "Referência Multibanco", descricao: "Pagamento por referência em 72 horas." },
  { id: "debito_direto", label: "Débito direto (SEPA)", descricao: "Cobrança automática em cada renovação." },
];

export type EmailRnavt = {
  id: number;
  /** Já mascarado pela API ("ge•••@agencia.pt"). */
  email: string;
};

export type AgenciaRnavt = {
  rnavt: string;
  nome: string;
  emails: EmailRnavt[];
};

export class AdesaoError extends Error {}

const API_URL = (process.env.NEXT_PUBLIC_TRAVELPLUS_API_URL || "https://app.travelplus.pt").replace(/\/+$/, "");
const TOKEN_KEY = "travelplus-adesao-token";

let tokenEmMemoria: string | null = null;

function guardarToken(token: string) {
  tokenEmMemoria = token;
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Sem sessionStorage (navegação privada): fica só em memória.
  }
}

function lerToken(): string {
  if (tokenEmMemoria) return tokenEmMemoria;
  try {
    tokenEmMemoria = window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    tokenEmMemoria = null;
  }
  return tokenEmMemoria ?? "";
}

async function api<T>(caminho: string, dados: Record<string, unknown>): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}/api/adesao/${caminho}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(dados),
    });
  } catch {
    throw new AdesaoError("Não foi possível contactar o TravelPlus. Verifique a ligação e tente outra vez.");
  }

  const json = (await resposta.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!resposta.ok || json === null) {
    throw new AdesaoError(
      json?.message ??
        (resposta.status === 429
          ? "Demasiados pedidos seguidos. Aguarde um pouco e tente outra vez."
          : "Não foi possível continuar. Tente daqui a pouco ou fale connosco."),
    );
  }
  return json;
}

/** Procura a agência no Registo Nacional e devolve os emails registados (mascarados). */
export async function procurarRnavt(rnavt: string): Promise<AgenciaRnavt> {
  const r = await api<{ token: string; rnavt: string; nome: string; emails: EmailRnavt[] }>("rnavt", { rnavt });
  guardarToken(r.token);
  if (r.emails.length === 0) {
    throw new AdesaoError(
      "Não há nenhum email registado para esta agência no Registo Nacional. Fale connosco para concluir a adesão.",
    );
  }
  return { rnavt: r.rnavt, nome: r.nome, emails: r.emails };
}

/** Envia um código de 6 dígitos para o email escolhido (pelo id). */
export async function enviarCodigo(emailId: number): Promise<void> {
  await api("codigo", { token: lerToken(), email: emailId });
}

/** Confirma o código recebido por email. */
export async function confirmarCodigo(codigo: string): Promise<void> {
  await api("codigo/confirmar", { token: lerToken(), codigo });
}

/**
 * Regista o plano, a duração e o método escolhidos. O pagamento online ainda não existe:
 * a equipa TravelPlus contacta a agência para o concluir.
 */
export async function registarPedido(dados: {
  plano: string;
  duracao: string;
  metodo: MetodoPagamento;
}): Promise<void> {
  await api("pedido", { token: lerToken(), ...dados });
}
