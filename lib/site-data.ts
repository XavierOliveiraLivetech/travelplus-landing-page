import type { FeatureId } from "@/components/FeatureVisuals";
import type { DorPainVisualId } from "@/components/DorPainVisuals";

export const SALES_EMAIL = "info@livetech.pt";
/** Plataforma TravelPlus — destino do botão final da adesão. */
export const PLATFORM_URL = "https://app.travelplus.pt";

export function formatPlanoPrice(value: number | null): string {
  if (value === null) {
    return "—";
  }

  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Dores (pain points): the header's "Problemas" dropdown and one page each
 * at /problemas/<slug>. Placeholder data: this will come from the admin page.
 *
 * Each page pictures the pain with its own animation (components/DorPainVisuals)
 * and the fix with a demo the homepage already uses:
 * - feature: one of the bento's animated cards (components/FeatureVisuals)
 * - tools-merge: the scattered tools merging into TravelPlus (ToolsMerge)
 * - proposta: the "Proposta em PDF" demo from the Coming Soon page (PropostaFlow)
 * - platform: the full search → payment demo (PlatformFlow)
 */
export type DorPoint = { title: string; body?: string };

export type DorSolutionVisual =
  | { kind: "feature"; id: FeatureId }
  | { kind: "tools-merge" }
  | { kind: "platform" }
  | { kind: "proposta" }
  | { kind: "search-widget" };

export type Dor = {
  slug: string;
  /** Short name of the pain: menu row and page title */
  title: string;
  /** Meta description of the dor's page */
  summary: string;
  pain: { title: string; body: string; visual: DorPainVisualId };
  solution: {
    title: string;
    lead: string;
    points: DorPoint[];
    visual: DorSolutionVisual;
  };
};

export function dorHref(slug: string) {
  return `/problemas/${slug}`;
}

export const DORES: Dor[] = [
  {
    slug: "pesquisa",
    title: "Pesquisa operador a operador",
    summary:
      "Deixa de repetir a mesma pesquisa em cada operador: o TravelPlus pesquisa em todos ao mesmo tempo e mostra as ofertas lado a lado.",
    pain: {
      title: "Dezenas de separadores abertos. O mesmo pedido, pesquisado operador a operador.",
      body: "Repetes a mesma pesquisa em todos os operadores, vezes sem conta: o mesmo destino, as mesmas datas e o mesmo número de passageiros. E, no fim, ainda tens de comparar tudo à mão.",
      visual: "tabs",
    },
    solution: {
      title: "Uma pesquisa. Todos os teus operadores.",
      lead: "O motor multi-operador pesquisa ao mesmo tempo em todos os operadores com que trabalhas e devolve as ofertas lado a lado.",
      points: [
        {
          title: "Escreves o pedido uma vez",
          body: "Destino, datas e passageiros num só formulário, para todos os operadores.",
        },
        {
          title: "Ofertas no mesmo formato",
          body: "Preço, hotel e voo lado a lado, seja qual for o operador.",
        },
        {
          title: "O melhor preço à vista",
          body: "Comparas num relance, sem folhas de cálculo ao lado.",
        },
      ],
      visual: { kind: "feature", id: "operadores" },
    },
  },
  {
    slug: "orcamentos",
    title: "Orçamentos feitos à mão",
    summary:
      "Acaba com os preços copiados à mão: no TravelPlus, o orçamento sai da própria pesquisa, com os valores certos.",
    pain: {
      title: "Preços em todo o lado. Copiados à mão para mais um orçamento.",
      body: "O voo num site, o hotel noutro, os extras num email. Montas cada orçamento peça a peça, a passar valores para um documento, e basta um número mal copiado para perderes a margem.",
      visual: "copy",
    },
    solution: {
      title: "Um orçamento pronto a enviar num clique.",
      lead: "O TravelPlus junta pesquisa, preços e extras numa só plataforma. Os valores e os dados da pesquisa entram sozinhos no orçamento, sem erros pelo caminho.",
      points: [
        {
          title: "Sem copiar valores",
          body: "Os valores passam automaticamente para o orçamento.",
        },
        {
          title: "Escolha dos extras",
          body: "O preço total é atualizado à medida que escolhes os seguros e os serviços.",
        },
        {
          title: "Orçamento pronto a enviar",
          body: "Envias o orçamento com as cores da tua agência.",
        },
      ],
      visual: { kind: "proposta" },
    },
  },
  {
    slug: "fora-de-horas",
    title: "Vendas perdidas fora de horas",
    summary:
      "À noite e ao fim de semana a tua agência fecha, mas os teus clientes não. Com o widget do TravelPlus, o teu site pesquisa ofertas a qualquer hora.",
    pain: {
      title: "À noite e ao fim de semana, o teu cliente quer reservar. E a tua agência está fechada.",
      body: "Muitos clientes só têm tempo para planear as férias depois do trabalho. Se o teu site tiver apenas um formulário de contacto e não permitir aos clientes fazer pesquisas nem reservas, estás automaticamente a perder clientes.",
      visual: "closed",
    },
    solution: {
      title: "O teu site continua a vender quando a tua agência fecha.",
      lead: "O motor de pesquisa do TravelPlus no teu site, com o teu domínio e a imagem da tua agência.",
      points: [
        {
          title: "Pesquisa a qualquer hora",
          body: "O teu cliente vê ofertas reais dos teus operadores à noite e ao fim de semana.",
        },
        {
          title: "Com a tua marca",
          body: "Cores, logo e domínio da tua agência, sem levares o cliente para outro site.",
        },
        {
          title: "Pedidos completos de manhã",
          body: "Cada pedido chega com destino, datas e a oferta que o cliente escolheu.",
        },
      ],
      visual: { kind: "search-widget" },
    },
  },
  {
    slug: "tempo",
    title: "Pouco tempo para vender",
    summary:
      "Muitas pesquisas e muitos orçamentos deixam-te pouco tempo para vender. O TravelPlus trata da parte repetitiva, da pesquisa ao pagamento.",
    pain: {
      title: "Muitas pesquisas. Muitos orçamentos. Pouco tempo para vender.",
      body: "O teu dia passa entre sites de operadores, folhas de cálculo e emails. Quando finalmente terminas essas tarefas, já não sobra tempo para vender.",
      visual: "time",
    },
    solution: {
      title: "Da pesquisa ao pagamento, num só fluxo.",
      lead: "O TravelPlus trata da parte repetitiva: pesquisa em vários operadores, soma o valor dos extras ao preço total e guarda os dados dos passageiros. A tua equipa fica com mais tempo para vender!",
      points: [
        {
          title: "Preços de cada operador com um clique",
          body: "Comparas os operadores numa única pesquisa.",
        },
        {
          title: "Dados preenchidos apenas uma vez",
          body: "Passageiros e pagamento no mesmo fluxo, sem precisares de copiar dados entre ferramentas.",
        },
        {
          title: "Mais tempo para dedicares aos teus clientes",
          body: "Menos tarefas repetidas, mais conversas que acabam em reserva.",
        },
      ],
      visual: { kind: "platform" },
    },
  },
];

export const HERO = {
  title: "A tecnologia que faz a tua agência vender mais viagens",
  lead: "Motor de pesquisa, orçamentos, reservas e gestão - pensado para a tua agência trabalhar com mais rapidez e organização.",
};

export const PROBLEM = {
  title: "Menos ferramentas soltas. Mais controlo para a tua agência.",
  lead: "Os teus consultores perdem tempo a saltar entre sites de operadores, folhas de cálculo e emails? O TravelPlus concentra a pesquisa e a venda num fluxo único.",
};

export const FEATURES = [
  {
    id: "widget",
    title: "Widget no teu site",
    body: "Integra a pesquisa no teu site, com domínio e identidade visual alinhados à tua agência.",
  },
  {
    id: "operadores",
    title: "Motor multi-operador",
    body: "Compara pacotes de vários operadores numa só pesquisa, com resultados rápidos para a tua equipa e para os teus clientes.",
  },
  {
    id: "orcamentos",
    title: "Orçamentos e reservas",
    body: "Do primeiro orçamento à confirmação - com uma área reservada para os teus clientes e uma única ferramenta para ti.",
  },
  {
    id: "gestao",
    title: "Gestão centralizada",
    body: "Backoffice para gerir a tua equipa, subscrições, sincronizações e o dia-a-dia da tua agência.",
  },
  {
    id: "cliente",
    title: "Área reservada do cliente",
    body: "O teu cliente acompanha propostas e reservas num espaço próprio - com a tua agência em destaque.",
  },
] as const;

export const STEPS = [
  {
    step: "01",
    title: "Escolhes o plano",
    body: "Entry, Standard, Premium ou Enterprise - conforme o tamanho da tua equipa e o nível de branding que queres.",
  },
  {
    step: "02",
    title: "Configuras a tua agência",
    body: "Domínio, logo, utilizadores e operadores. Em pouco tempo a pesquisa está pronta a usar.",
  },
  {
    step: "03",
    title: "Vendes no teu fluxo",
    body: "A tua equipa pesquisa, orçamenta e reserva sem sair da plataforma - e o teu cliente acompanha tudo online.",
  },
] as const;

export const PRICING_SECTION = {
  title: "Planos transparentes.",
  lead: "Subscrição mensal, semestral ou anual. Tu escolhes. Sem surpresas.",
};

export const CTA = {
  title: "Pronto para modernizar a tua agência?",
  lead: "Escolhe o plano ideal para a tua agência e fala connosco.",
};

type PlanoPrecos = {
  mensal: number | null;
  semestral: number | null;
  anual: number | null;
};

export type Plano = {
  slug: string;
  nome: string;
  descricao: string;
  requires_sales_contact: boolean;
  highlighted?: boolean;
  precos: PlanoPrecos;
  feature_highlights: string[];
};

/** Alinhado com PlanoSeeder — editar aqui quando mudarem preços ou copy. */
export const PLANOS: Plano[] = [
  {
    slug: "entry",
    nome: "Entry",
    descricao: "Para começar - ideal para equipas pequenas.",
    requires_sales_contact: false,
    precos: { mensal: 49, semestral: 279, anual: 499 },
    feature_highlights: [
      "1 utilizador staff",
      "Motor de pesquisa",
      "Widget para o site",
      "Subdomínio TravelPlus",
      "Logo personalizado",
    ],
  },
  {
    slug: "standard",
    nome: "Standard",
    descricao: "O equilíbrio certo para a tua agência crescer.",
    requires_sales_contact: false,
    highlighted: true,
    precos: { mensal: 99, semestral: 549, anual: 999 },
    feature_highlights: [
      "3 utilizadores staff",
      "Sem “Powered by”",
      "Reservas manuais",
      "Módulo geografia",
      "Domínio personalizado",
    ],
  },
  {
    slug: "premium",
    nome: "Premium",
    descricao: "Mais capacidade e a tua marca em todo o lado.",
    requires_sales_contact: false,
    precos: { mensal: 199, semestral: 1099, anual: 1999 },
    feature_highlights: [
      "10 utilizadores staff",
      "Branding completo + favicon",
      "Todos os calendários e widgets",
      "Destaques na geografia",
      "Domínio personalizado",
    ],
  },
  {
    slug: "enterprise",
    nome: "Enterprise",
    descricao: "À tua medida - com acompanhamento personalizado.",
    requires_sales_contact: true,
    precos: { mensal: null, semestral: null, anual: null },
    feature_highlights: [
      "Todas as funcionalidades",
      "Utilizadores ilimitados",
      "Integrações à medida",
      "Acompanhamento comercial",
    ],
  },
];

export type DuracaoSubscricao = "mensal" | "semestral" | "anual";

export const DURACAO_LABELS: Record<DuracaoSubscricao, string> = {
  mensal: "Mensal",
  semestral: "Semestral",
  anual: "Anual",
};

export const DURACAO_PERIOD_SUFFIX: Record<DuracaoSubscricao, string> = {
  mensal: "/ mês",
  semestral: "/ semestre",
  anual: "/ ano",
};
