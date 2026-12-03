# Pagamentos com ifthenpay (Multibanco e MB WAY)

Guia simples de como funcionam os pagamentos no formulário de adesão (`/aderir`).

## A ideia em 30 segundos

Há 3 participantes:

1. **O browser do cliente**: o formulário onde ele escolhe pagar.
2. **O nosso servidor**: o Next.js deste projeto, nas rotas `app/api/...`.
3. **O ifthenpay**: a empresa que trata do dinheiro.

O browser **nunca** fala diretamente com o ifthenpay. Fala com o nosso servidor,
e é o servidor que fala com o ifthenpay. Porquê? Porque para falar com o
ifthenpay são precisas chaves secretas, e tudo o que está no browser pode ser
visto por qualquer pessoa.

```
 Cliente (browser)          Nosso servidor                 ifthenpay
 ─────────────────          ──────────────                 ─────────
 1. "Quero pagar"  ───────▶ POST /api/pagamentos
                            calcula o preço
                            cria a encomenda  ───────────▶ pede referência / MB WAY
                            guarda a encomenda ◀────────── responde
    mostra referência ◀──── devolve os dados
    ou "aceite na app"

 2. "Já pagou?"    ───────▶ GET /api/pagamentos/TP…
    (de x em x seg.)        responde o estado

 3.                         GET /api/ifthenpay/callback ◀── "a encomenda TP… foi paga!"
                            confirma e marca como paga
                            responde 200 ───────────────▶ "recebido"
```

## Os dois métodos

**Multibanco**: o ifthenpay dá-nos uma Entidade e uma Referência. Mostramos ao
cliente, ele paga no multibanco ou no homebanking quando quiser (até 3 dias,
configurável). Quando paga, o ifthenpay chama o nosso callback.

**MB WAY**: enviamos ao ifthenpay o telemóvel do cliente. O cliente recebe uma
notificação na app MB WAY e tem **4 minutos** para aceitar. Enquanto isso, o
formulário pergunta ao servidor "já pagou?" a cada 3 segundos.

## O callback

O callback é um endereço do nosso site que o ifthenpay chama sozinho quando
um pagamento entra. É como uma campainha: o ifthenpay "toca" e nós abrimos.

- O ifthenpay chama `GET /api/ifthenpay/callback?key=…&orderId=…&amount=…`.
- Verificamos 3 coisas: a `key` é a nossa palavra secreta (anti-phishing key)?
  A encomenda existe? O valor é igual ao da encomenda?
- Se estiver tudo certo, respondemos **200** e o ifthenpay fica descansado.
- Se respondermos outra coisa, o ifthenpay tenta outra vez mais tarde (até 13 vezes).
- Se o mesmo aviso chegar duas vezes, não faz mal: a encomenda já está paga e
  não fazemos nada em dobro.

## Onde está cada coisa

| Ficheiro | O que faz |
|---|---|
| `lib/ifthenpay/config.ts` | Lê as chaves do `.env.local`. Sem chaves, liga o modo simulação. |
| `lib/ifthenpay/http.ts` | Envia pedidos ao ifthenpay (com limite de 15 s). |
| `lib/ifthenpay/multibanco.ts` | **Driver Multibanco**: pede uma referência. |
| `lib/ifthenpay/mbway.ts` | **Driver MB WAY**: envia o pedido para a app e consulta o estado. |
| `lib/ifthenpay/callback.ts` | Lê e valida o aviso do ifthenpay. |
| `lib/ifthenpay/simulacao.ts` | Pagamentos a fingir, para testar sem chaves. |
| `lib/pagamentos/servico.ts` | As regras: preço, número da encomenda, o que fazer quando é paga. |
| `lib/pagamentos/store.ts` | Onde se guardam as encomendas (**provisório: memória**). |
| `app/api/pagamentos/route.api.ts` | `POST`: o formulário pede um pagamento. |
| `app/api/pagamentos/[orderId]/route.api.ts` | `GET`: o formulário pergunta o estado. |
| `app/api/ifthenpay/callback/route.api.ts` | `GET`: o ifthenpay avisa que foi pago. |
| `app/aderir/AdesaoWizard.tsx` | O formulário (passo "Pagamento"). |
| `scripts/ativar-callback-ifthenpay.mjs` | Regista o endereço do callback no ifthenpay. |

As rotas chamam-se `route.api.ts` (e não `route.ts`) para a versão estática do
site no GitHub Pages as ignorar: lá não há servidor. Nessa versão, o pagamento
é simulado no próprio browser.

## Testar sem chaves (modo simulação)

Sem chaves no `.env.local`, em desenvolvimento tudo funciona a fingir:

- Multibanco: aparece a entidade `99999` e uma referência inventada.
- MB WAY: passa a "pago" ao fim de 8 segundos. Os números `910000000` a
  `910000009` são recusados, para testar o erro.
- Para simular o callback, abrir no browser (trocar o `orderId`):
  `http://localhost:3001/api/ifthenpay/callback?key=simulacao&orderId=TP…&amount=49.00`

## Passar para pagamentos reais

1. **Pedir ao ifthenpay** o contrato com Multibanco (referências dinâmicas) e MB WAY.
   Eles dão: `MB KEY`, `MBWAY KEY` e a chave de backoffice. Pedir também chaves de teste.
2. **Copiar** `.env.local.example` para `.env.local` e preencher as chaves.
   Inventar uma `IFTHENPAY_ANTI_PHISHING_KEY` (ex.: 32 letras e números aleatórios).
3. **Pôr o site online** num servidor Node (build normal `npm run build` + `npm start`),
   não no GitHub Pages, com as mesmas variáveis de ambiente.
4. **Ativar o callback**: `node --env-file=.env.local scripts/ativar-callback-ifthenpay.mjs`
   (ou enviar ao suporte do ifthenpay o endereço que o script imprime).
5. **Trocar a memória por uma base de dados** em `lib/pagamentos/store.ts`.
   Com memória, se o servidor reiniciar as encomendas perdem-se.
6. **Ligar ao backend** em `aoConfirmarPagamento` (`lib/pagamentos/servico.ts`):
   criar a conta, ativar a subscrição, enviar o email.
7. **Fazer um pagamento real pequeno** de cada método e confirmar que o callback chega.

## Regras de segurança que já estão no código

- As chaves só existem no servidor (nenhuma começa por `NEXT_PUBLIC_`).
- O preço é sempre calculado no servidor a partir de `lib/site-data.ts`.
  O browser não consegue mudar o valor a pagar.
- O callback só é aceite com a anti-phishing key certa e com o valor certo.
- Em produção, se faltar uma chave, o servidor dá erro em vez de simular.
