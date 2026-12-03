/**
 * Regista o nosso endereço de callback no ifthenpay (corre UMA vez por método,
 * quando o site já está online com o endereço final).
 *
 * Uso:
 *   node --env-file=.env.local scripts/ativar-callback-ifthenpay.mjs
 *
 * Precisa de: IFTHENPAY_BACKOFFICE_KEY, IFTHENPAY_MB_KEY, IFTHENPAY_MBWAY_KEY,
 * IFTHENPAY_ANTI_PHISHING_KEY e SITE_URL.
 *
 * Alternativa sem script: enviar ao suporte do ifthenpay o endereço que este
 * script imprime e pedir para ativarem o callback.
 */

const ENDPOINT = "https://ifthenpay.com/api/endpoint/callback/activation";

const env = (nome) => {
  const valor = process.env[nome]?.trim();
  if (!valor) {
    console.error(`Falta a variável ${nome} no .env.local`);
    process.exit(1);
  }
  return valor;
};

const backofficeKey = env("IFTHENPAY_BACKOFFICE_KEY");
const antiPhishingKey = env("IFTHENPAY_ANTI_PHISHING_KEY");
const siteUrl = env("SITE_URL").replace(/\/+$/, "");

// Os [ENTRE_PARENTESES] são trocados pelo ifthenpay pelos valores reais de cada pagamento.
const callbackUrl =
  `${siteUrl}/api/ifthenpay/callback` +
  "?key=[ANTI_PHISHING_KEY]&orderId=[ORDER_ID]&amount=[AMOUNT]&requestId=[REQUEST_ID]" +
  "&entity=[ENTITY]&reference=[REFERENCE]&payment_datetime=[PAYMENT_DATETIME]";

const metodos = [
  { nome: "Multibanco", entidade: "MB", subentidade: env("IFTHENPAY_MB_KEY") },
  { nome: "MB WAY", entidade: "MBWAY", subentidade: env("IFTHENPAY_MBWAY_KEY") },
];

console.log(`Endereço de callback:\n  ${callbackUrl}\n`);

for (const metodo of metodos) {
  const resposta = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chave: backofficeKey,
      entidade: metodo.entidade,
      subentidade: metodo.subentidade,
      antiPhishingKey,
      urlCb: callbackUrl,
    }),
  });
  const texto = await resposta.text();
  // O ifthenpay responde "OK: ..." quando corre bem.
  const ok = resposta.ok && texto.trim().startsWith("OK");
  console.log(`${ok ? "✔" : "✘"} ${metodo.nome}: HTTP ${resposta.status} ${texto.trim()}`);
  if (!ok) process.exitCode = 1;
}
