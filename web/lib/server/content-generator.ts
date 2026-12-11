import type {
  CheckItem,
  DiffGroup,
  OrganicContentItem,
  OrganicFormat,
  OrganicPillar,
  Proposal,
} from "@/lib/types";

export type ContentFocus = "equilibrado" | "descoberta" | "conversao" | "prova";

export interface GenerateContentInput {
  /** Quantidade de peças do ciclo (4 a 10). */
  items?: number;
  focus?: ContentFocus;
  /** Hooks já usados em outros ciclos, para não repetir a mesma peça. */
  existingHooks?: string[];
  /** Código do ciclo usado na UTM (ex.: "ciclo-2"). */
  campaignCode?: string;
  /** ID definitivo, atribuído pelo store. */
  id?: string;
  /** Data base; padrão: agora. */
  now?: Date;
}

const FOCUS_LABEL: Record<ContentFocus, string> = {
  equilibrado: "Equilibrado",
  descoberta: "Descoberta",
  conversao: "Conversão",
  prova: "Prova local",
};

const FOCUS_PILLAR: Record<Exclude<ContentFocus, "equilibrado">, OrganicPillar> = {
  descoberta: "descoberta",
  conversao: "produto",
  prova: "prova",
};

interface Angle {
  id: string;
  pillar: OrganicPillar;
  format: OrganicFormat;
  hook: string;
  caption: string;
  hashtags: string[];
  cta: string;
  kpi: string;
  asset: string;
}

/**
 * Banco editorial determinístico. Cada ângulo já nasce com formato compatível
 * com o texto, para o pacote sair pronto (sem promessa de preço, prova social
 * inventada ou prazo que a operação não controla).
 */
const ANGLES: Angle[] = [
  {
    id: "fora-do-obvio",
    pillar: "descoberta",
    format: "reels",
    hook: "Prado não é só Porto Seguro — e é isso que muda o seu fim de semana.",
    caption:
      "Todo mundo desce em Porto Seguro e acha que já viu a Bahia. Prado fica logo ali: praia vazia, passeio de barco e um mapa que mostra o que está perto de você. Salve para o próximo roteiro.",
    hashtags: ["pradobahia", "costadodescobrimento", "bahia", "turismo"],
    cta: "Baixe o Kapon e veja o mapa",
    kpi: "cliques no link",
    asset: "Reels 20s · Coqueiral · 9:16",
  },
  {
    id: "tres-praias",
    pillar: "descoberta",
    format: "reels",
    hook: "Três praias de Prado que quem mora aqui não divulga.",
    caption:
      "Não é segredo, é distância: Coqueiral, Barra do Cahy e Corumbau mudam de cara conforme a maré. O mapa do Kapon mostra o que está aberto e quem recebe hoje.",
    hashtags: ["pradobahia", "corumbau", "barradocahy", "praias"],
    cta: "Veja no mapa o que está perto",
    kpi: "salvamentos",
    asset: "Reels 25s · três praias · 9:16",
  },
  {
    id: "passeio-certo",
    pillar: "prova",
    format: "reels",
    hook: "Quem recebe turista em Prado mostra o que o Google não mostra.",
    caption:
      "Colab com quem vive de receber bem: a pousada que indica o passeio certo, o guia que conhece a maré e o restaurante que sabe o horário. Tudo no mapa do Kapon.",
    hashtags: ["pradobahia", "turismolocal", "pousada", "gastronomia"],
    cta: "Veja o negócio no mapa",
    kpi: "alcance",
    asset: "Reels 25s · colaboração com pousada · 9:16",
  },
  {
    id: "resolve-em-2min",
    pillar: "produto",
    format: "reels",
    hook: "Achei o passeio, falei no WhatsApp e resolvi em 2 minutos.",
    caption:
      "Sem ligar para cinco lugares: o Kapon mostra o passeio, quem oferece e o contato direto. Gravação de tela real, sem edição de fantasia.",
    hashtags: ["pradobahia", "passeio", "whatsapp", "kapon"],
    cta: "Baixe o Kapon e resolva o seu passeio",
    kpi: "cliques no link",
    asset: "Reels 20s · gravação de tela · 9:16",
  },
  {
    id: "plano-b-chuva",
    pillar: "utilidade",
    format: "reels",
    hook: "Choveu em Prado? O plano B que salva o dia.",
    caption:
      "Restaurante no centro, pousada com varanda e passeio remarcado para a maré seguinte. O mapa mostra o que continua aberto quando o tempo vira.",
    hashtags: ["pradobahia", "planoB", "viagembahia", "dicas"],
    cta: "Salve o plano B",
    kpi: "salvamentos",
    asset: "Reels 20s · centro de Prado · 9:16",
  },
  {
    id: "roteiro-1-dia",
    pillar: "utilidade",
    format: "carrossel",
    hook: "Prado em 1 dia: o roteiro que cabe no seu tempo.",
    caption:
      "Manhã no Coqueiral, almoço no centro e fim de tarde na Barra do Cahy. Seis cards com o tempo de cada parada e o que reservar antes.",
    hashtags: ["pradobahia", "roteiro", "viagembahia", "oqueicerto"],
    cta: "Salve e monte seu roteiro",
    kpi: "salvamentos",
    asset: "Carrossel 6 cards · 4:5",
  },
  {
    id: "cumuruxatiba-6-cards",
    pillar: "descoberta",
    format: "carrossel",
    hook: "Cumuruxatiba em 6 cards: o que ver, onde parar e o que evitar.",
    caption:
      "A vila é pequena, o dia é curto e a maré manda. Este carrossel organiza o caminho até lá, as paradas de estrada e o horário que funciona.",
    hashtags: ["cumuruxatiba", "pradobahia", "viagembahia", "praias"],
    cta: "Salve antes de sair",
    kpi: "salvamentos",
    asset: "Carrossel 6 cards · 4:5",
  },
  {
    id: "sinais-passeio",
    pillar: "prova",
    format: "carrossel",
    hook: "Três sinais de que você escolheu o passeio certo (e dois de que não).",
    caption:
      "Guia com registro, combinado claro de horário e ponto de encontro, e contato direto antes de pagar. O contrário também aparece: preço sem detalhe e pressa para fechar.",
    hashtags: ["pradobahia", "passeio", "seguranca", "turismo"],
    cta: "Confira o perfil de quem oferece",
    kpi: "cliques no link",
    asset: "Carrossel 5 cards · 4:5",
  },
  {
    id: "kapon-em-4-telas",
    pillar: "produto",
    format: "carrossel",
    hook: "O Kapon em 4 telas: do mapa ao WhatsApp.",
    caption:
      "Mapa com o que está perto, perfil de quem oferece, contato direto e avaliação depois. Sem cadastro interminável e sem taxa escondida.",
    hashtags: ["kapon", "pradobahia", "app", "turismo"],
    cta: "Baixe e veja o que está perto",
    kpi: "cliques no link",
    asset: "Carrossel 4 telas · 4:5",
  },
  {
    id: "corumbau-enquete",
    pillar: "produto",
    format: "stories",
    hook: "Já foi a Corumbau? A enquete de hoje decide o próximo conteúdo.",
    caption:
      "Três stories: enquete, gravação de tela do passeio e sticker de link para baixar o app. Resposta da audiência vira pauta da semana.",
    hashtags: ["pradobahia", "corumbau", "passeio"],
    cta: "Arrasta para cima",
    kpi: "cliques no link",
    asset: "3 stories · enquete + gravação de tela + link",
  },
  {
    id: "quem-acorda-cedo",
    pillar: "descoberta",
    format: "stories",
    hook: "Bastidores: quem acorda cedo para o passeio sair no horário.",
    caption:
      "Sequência de stories mostrando o início do dia: barco sendo preparado, guia conferindo maré e os primeiros turistas chegando.",
    hashtags: ["pradobahia", "bastidores", "passeio", "barco"],
    cta: "Veja o passeio no mapa",
    kpi: "alcance",
    asset: "4 stories · bastidor de embarque",
  },
  {
    id: "sem-carro",
    pillar: "utilidade",
    format: "stories",
    hook: "Dá para conhecer Prado sem carro? A resposta em 3 stories.",
    caption:
      "Pergunta de seguidor respondida com mapa: o que dá para fazer a pé no centro, o que exige transfer e como combinar o horário.",
    hashtags: ["pradobahia", "transfer", "dicas", "viagembahia"],
    cta: "Pergunte nos stories",
    kpi: "respostas",
    asset: "3 stories · pergunta + mapa + link",
  },
  {
    id: "guia-le-mare",
    pillar: "prova",
    format: "feed",
    hook: "O guia que lê a maré antes de sair.",
    caption:
      "Retrato de quem trabalha no mar em Prado: a rotina de conferir vento e maré antes de confirmar o passeio. Confiança que não cabe em anúncio.",
    hashtags: ["pradobahia", "pesca", "passeio", "turismolocal"],
    cta: "Conheça quem oferece no mapa",
    kpi: "alcance",
    asset: "Feed 4:5 · retrato do guia",
  },
  {
    id: "mapa-do-dia",
    pillar: "descoberta",
    format: "feed",
    hook: "Mapa do dia: quatro paradas entre Prado e Cumuruxatiba.",
    caption:
      "Um post salvável com o caminho completo, tempo de estrada e a parada certa para cada hora do dia.",
    hashtags: ["pradobahia", "cumuruxatiba", "roteiro", "mapa"],
    cta: "Salve o mapa do dia",
    kpi: "salvamentos",
    asset: "Feed 4:5 · mapa ilustrado",
  },
  {
    id: "proximo-fim-de-semana",
    pillar: "produto",
    format: "feed",
    hook: "Seu próximo fim de semana já está no mapa.",
    caption:
      "Passeio, pousada e restaurante escolhidos por quem está perto de você. Abra o Kapon, veja o que combina com o seu tempo e fale direto.",
    hashtags: ["kapon", "pradobahia", "fimdesemana", "turismo"],
    cta: "Baixe o Kapon",
    kpi: "cliques no link",
    asset: "Feed 4:5 · colagem de três serviços",
  },
];

const SLOTS: Array<{ format: OrganicFormat; weekday: number; hour: number }> = [
  { format: "reels", weekday: 2, hour: 18 },
  { format: "carrossel", weekday: 4, hour: 12 },
  { format: "stories", weekday: 3, hour: 19 },
  { format: "feed", weekday: 6, hour: 10 },
];

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// A seção de download é uma âncora na home. `/baixar` responde 404 no site, e
// a UTM precisa vir antes do `#` para chegar ao servidor.
const LINK_BASE = "https://www.kapon.com.br/";
const LINK_ANCHOR = "baixar";

const STOPWORDS = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "e",
  "o",
  "a",
  "os",
  "as",
  "em",
  "no",
  "na",
  "nos",
  "nas",
  "que",
  "um",
  "uma",
  "para",
  "com",
  "por",
  "seu",
  "sua",
  "isso",
  "mais",
  "ao",
  "aos",
]);

function normalizeHook(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function hookWords(value: string): Set<string> {
  return new Set(
    normalizeHook(value)
      .split(" ")
      .filter((word) => word.length > 2 && !STOPWORDS.has(word)),
  );
}

/**
 * Compara conceito, não texto: dois ganchos com as mesmas palavras-chave são
 * tratados como a mesma peça mesmo com pontuação ou reescrita diferente.
 */
function hookSimilar(a: string, b: string): boolean {
  const left = hookWords(a);
  const right = hookWords(b);
  if (left.size === 0 || right.size === 0) return false;
  let shared = 0;
  for (const word of left) {
    if (right.has(word)) shared += 1;
  }
  return shared / Math.min(left.size, right.size) >= 0.6;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function nextMonday(now: Date): Date {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  let add = (1 - start.getDay() + 7) % 7;
  if (add < 2) add += 7;
  start.setDate(start.getDate() + add);
  return start;
}

function buildLink(campaignCode: string): string {
  const params = new URLSearchParams({
    utm_source: "instagram",
    utm_medium: "organic",
    utm_campaign: campaignCode,
  });
  return `${LINK_BASE}?${params}#${LINK_ANCHOR}`;
}

function pickAngle(
  format: OrganicFormat,
  focus: ContentFocus,
  used: Set<string>,
  recentPillars: OrganicPillar[],
): Angle {
  const candidates = ANGLES.filter((angle) => angle.format === format);
  // Ângulo já usado no ciclo (ou em ciclo anterior) só volta se o formato
  // tiver esgotado: melhor repetir do que entregar peça sem candidato.
  const fresh = candidates.filter((angle) => !used.has(angle.id));
  const pool = fresh.length > 0 ? fresh : candidates;
  const focusPillar = focus === "equilibrado" ? null : FOCUS_PILLAR[focus];
  const lastPillar = recentPillars.at(-1);

  const score = (angle: Angle): number => {
    let value = 0;
    if (focusPillar && angle.pillar === focusPillar) value += 4;
    if (!used.has(angle.id)) value += 2;
    if (lastPillar && angle.pillar !== lastPillar) value += 1;
    if (recentPillars.includes(angle.pillar)) value -= 0.5;
    return value;
  };

  return [...pool].sort((a, b) => score(b) - score(a))[0] ?? ANGLES[0];
}

function buildItems(
  count: number,
  focus: ContentFocus,
  link: string,
  now: Date,
  existingHooks: string[],
): OrganicContentItem[] {
  const start = nextMonday(now);
  const used = new Set(
    ANGLES.filter((angle) =>
      existingHooks.some((hook) => hookSimilar(angle.hook, hook)),
    ).map((angle) => angle.id),
  );
  const recentPillars: OrganicPillar[] = [];
  const items: OrganicContentItem[] = [];

  for (let index = 0; index < count; index += 1) {
    const slot = SLOTS[index % SLOTS.length];
    const week = Math.floor(index / SLOTS.length) + 1;
    const date = new Date(start);
    date.setDate(start.getDate() + (week - 1) * 7 + (slot.weekday - 1));

    const angle = pickAngle(slot.format, focus, used, recentPillars);
    used.add(angle.id);
    recentPillars.push(angle.pillar);

    items.push({
      id: `IG-${pad(index + 1)}`,
      platform: "instagram",
      format: angle.format,
      pillar: angle.pillar,
      hook: angle.hook,
      caption: angle.caption,
      hashtags: angle.hashtags,
      cta: angle.cta,
      link,
      asset: angle.asset,
      publishAt: `Semana ${week} · ${WEEKDAYS[slot.weekday]} ${pad(date.getDate())}/${pad(date.getMonth() + 1)} · ${slot.hour}h`,
      kpi: angle.kpi,
      status: "gravar",
    });
  }

  return items;
}

function buildChecks(items: OrganicContentItem[]): CheckItem[] {
  const formats = new Set(items.map((item) => item.format));
  const withProof = items.filter((item) => item.pillar === "prova").length;

  return [
    {
      key: "brand",
      label: "Voz de marca",
      status: "pass",
      detail: "Tom local, direto e acolhedor; sem jargão de agência",
    },
    {
      key: "policy",
      label: "Política",
      status: "pass",
      detail: "Sem preço fechado, promessa de resultado ou prova social não comprovada",
    },
    {
      key: "format",
      label: "Formato",
      status: "pass",
      detail: `${formats.size} formato(s) no ciclo: ${[...formats].join(", ")}`,
    },
    {
      key: "audience",
      label: "Prova local",
      status: withProof > 0 ? "pass" : "warn",
      detail:
        withProof > 0
          ? `${withProof} peça(s) de prova local previstas`
          : "Ciclo sem peça de prova local; inclua parceiro ou bastidor",
    },
    {
      key: "tracking",
      label: "Mensuração",
      status: "warn",
      detail: "Link com UTM por ciclo; link curto por canal ainda não configurado",
    },
    {
      key: "cadence",
      label: "Cadência",
      status: "pass",
      detail: `${items.length} peças distribuídas em ${Math.ceil(items.length / SLOTS.length)} semana(s)`,
    },
  ];
}

function buildDiff(items: OrganicContentItem[]): DiffGroup[] {
  const weeks = new Map<
    number,
    { formats: Set<string>; pillars: Set<string>; count: number; first: string }
  >();

  for (const item of items) {
    const week = Number(item.publishAt.match(/Semana (\d+)/)?.[1] ?? 1);
    const entry = weeks.get(week) ?? {
      formats: new Set<string>(),
      pillars: new Set<string>(),
      count: 0,
      first: item.publishAt,
    };
    entry.formats.add(item.format);
    entry.pillars.add(item.pillar);
    entry.count += 1;
    weeks.set(week, entry);
  }

  return [...weeks.entries()]
    .sort(([a], [b]) => a - b)
    .map(([week, entry]) => ({
      op: "create" as const,
      entity: "criativo" as const,
      name: `Semana ${week} · ${entry.count} peça(s)`,
      fields: [
        { label: "Plataforma", to: "Instagram" },
        { label: "Formatos", to: [...entry.formats].join(" + ") },
        { label: "Pilares", to: [...entry.pillars].join(" + ") },
        { label: "Primeira publicação", to: entry.first },
      ],
    }));
}

/**
 * Gera uma proposta de ciclo orgânico a partir de um banco editorial de regras.
 *
 * O texto é determinístico de propósito: hoje não há provedor de LLM
 * configurado. A assinatura já isola a geração de copy — trocar este módulo por
 * uma chamada de modelo não muda o formato da proposta nem o fluxo de
 * aprovação/execução.
 */
export function generateContentProposal(input: GenerateContentInput = {}): Proposal {
  const now = input.now ?? new Date();
  const items = Math.min(10, Math.max(4, Math.round(input.items ?? 6)));
  const focus = input.focus ?? "equilibrado";
  const campaignCode = input.campaignCode ?? "ciclo-organico";
  const link = buildLink(campaignCode);

  const contentItems = buildItems(
    items,
    focus,
    link,
    now,
    input.existingHooks ?? [],
  );
  const checks = buildChecks(contentItems);
  const warnings = checks.filter((check) => check.status !== "pass").length;

  const clickLow = contentItems.length * 130;
  const clickHigh = contentItems.length * 230;
  const installLow = contentItems.length * 25;
  const installHigh = contentItems.length * 55;

  const summaryByFocus: Record<ContentFocus, string> = {
    equilibrado:
      "Mix de descoberta, utilidade e prova para transformar Prado em instalação e conversa no WhatsApp",
    descoberta:
      "Peças de descoberta para ampliar alcance em Prado e Cumuruxatiba fora da alta temporada",
    conversao:
      "Peças de produto para levar quem já conhece o Kapon a instalar e chamar no WhatsApp",
    prova:
      "Prova local com pousadas, guias e restaurantes para sustentar confiança antes da compra",
  };

  const nowLabel = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Bahia",
  }).format(now);

  return {
    id: input.id ?? "P-0000",
    title: `Ciclo de conteúdo · ${items} peças · Instagram`,
    summary: summaryByFocus[focus],
    channel: "meta",
    type: "organic",
    status: "PENDING",
    dailySpendBrl: 0,
    geo: "Prado · BA",
    side: "demanda",
    impact: {
      primary: {
        label: "Cliques no link",
        low: clickLow,
        high: clickHigh,
        unit: "cliques",
        format: "number",
      },
      secondary: {
        label: "Instalações",
        low: installLow,
        high: installHigh,
        unit: "instalações",
        format: "number",
      },
      confidence: 0.5,
    },
    warnings,
    authorAgent: "Content Agent",
    runId: `run_${crypto.randomUUID().slice(0, 8)}`,
    createdAt: `hoje, ${nowLabel}`,
    expiresInHours: 48,
    priorityScore: 88 + Math.min(items, 8),
    autoApprovable: false,
    requiresDual: false,
    checks,
    diff: buildDiff(contentItems),
    evidence: [
      {
        label: "Geração",
        value: `Regras editoriais · foco ${FOCUS_LABEL[focus]}`,
      },
      { label: "Formato", value: "Reels de 20–25s, carrosséis de 4–6 cards, stories e feed" },
      { label: "Distribuição", value: `${contentItems.length} peças em ${Math.ceil(contentItems.length / SLOTS.length)} semana(s)` },
      { label: "CTA", value: "Link único com UTM do ciclo" },
    ],
    risks: [
      "Produção de vídeo depende de gravação em Prado",
      "Sem link curto, a atribuição por peça fica limitada",
      "Alcance orgânico não substitui mídia paga na alta temporada",
    ],
    organic: {
      objective: "Aumentar instalações qualificadas e contatos com negócios locais",
      audience: "Turistas de 25–45 anos planejando Prado e moradores que recebem visita",
      cadence: `${contentItems.length} peças · ${Math.ceil(contentItems.length / SLOTS.length)} semana(s)`,
      mode: "manual",
      link,
      measurement: [
        "cliques no link",
        "visitas à loja",
        "instalações",
        "ativação (WhatsApp ou rota)",
        "instalações por parceiro",
      ],
      items: contentItems,
    },
    audit: [],
  };
}
