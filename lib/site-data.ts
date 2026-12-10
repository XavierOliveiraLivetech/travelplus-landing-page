export const CONTACT_EMAIL = "info@livetech.pt";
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

export const HERO = {
  title: "A tecnologia que faz a tua agência vender mais viagens",
  lead: "Motor de pesquisa, orçamentos, reservas e gestão - pensado para agências que querem trabalhar com mais rapidez e organização.",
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
    body: "Compara pacotes de vários operadores numa só pesquisa, com resultados rápidos para a tua equipa e clientes.",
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
    body: "O cliente acompanha propostas e reservas num espaço próprio - com a tua agência em destaque.",
  },
] as const;

export const STEPS = [
  {
    step: "01",
    title: "Escolhes o plano",
    body: "Entry, Standard, Premium ou Enterprise - conforme o tamanho da equipa e o nível de branding.",
  },
  {
    step: "02",
    title: "Configuras a agência",
    body: "Domínio, logo, utilizadores e operadores. Em pouco tempo a pesquisa está pronta a usar.",
  },
  {
    step: "03",
    title: "Vendes no teu fluxo",
    body: "A equipa pesquisa, orçamenta e reserva sem sair da plataforma - e o cliente acompanha tudo online.",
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
    descricao: "O equilíbrio certo para a maioria das agências.",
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
    descricao: "Mais capacidade e branding completo.",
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
    descricao: "À medida - acompanhamento personalizado.",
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
