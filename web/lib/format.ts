import type {
  Channel,
  ImpactMetric,
  KeywordIntent,
  KeywordStatus,
  MatchType,
  OrganicFormat,
  OrganicItemStatus,
  OrganicPillar,
  OrganicPlatform,
  ProposalStatus,
  ProposalType,
} from "./types";

export function brl(value: number, opts?: { cents?: boolean }): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: opts?.cents ? 2 : 0,
    maximumFractionDigits: opts?.cents ? 2 : 0,
  }).format(value);
}

export function num(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

export function pct(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(0)}%`;
}

export const channelLabel: Record<Channel, string> = {
  google: "Google Ads",
  meta: "Meta",
  tiktok: "TikTok",
};

export const channelClasses: Record<Channel, string> = {
  meta: "bg-blue-50 text-blue-700 ring-blue-200",
  google: "bg-amber-50 text-amber-800 ring-amber-200",
  tiktok: "bg-zinc-900 text-white ring-zinc-700",
};

export const typeLabel: Record<ProposalType, string> = {
  strategy: "Estratégia",
  optimizer: "Otimização",
  creative: "Criativo",
  organic: "Orgânico",
};

export const statusLabel: Record<ProposalStatus, string> = {
  PENDING: "Pendente",
  APPROVING: "Aprovação 1/2",
  APPROVED: "Aprovada",
  AUTO_APPROVED: "Autoaprovada",
  EXECUTING: "Executando",
  EXECUTED: "Executada",
  EXECUTION_FAILED: "Falha na execução",
  CHANGES_REQUESTED: "Ajustes pedidos",
  REJECTED: "Rejeitada",
  EXPIRED: "Expirada",
};

export const statusClasses: Record<ProposalStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  APPROVING: "bg-sky-50 text-sky-700 ring-sky-200",
  APPROVED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  AUTO_APPROVED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  EXECUTING: "bg-violet-50 text-violet-700 ring-violet-200",
  EXECUTED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  EXECUTION_FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
  CHANGES_REQUESTED: "bg-orange-50 text-orange-700 ring-orange-200",
  REJECTED: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  EXPIRED: "bg-zinc-100 text-zinc-500 ring-zinc-200",
};

export function isPending(status: ProposalStatus): boolean {
  return status === "PENDING" || status === "APPROVING";
}

export function metricValue(metric: ImpactMetric, value: number): string {
  return metric.format === "currency" ? brl(value) : num(value);
}

export function metricUnit(metric: ImpactMetric): string {
  if (metric.format === "currency") {
    return metric.unit.includes("R$") ? "" : metric.unit;
  }
  return metric.unit;
}

export const matchTypeLabel: Record<MatchType, string> = {
  exact: "exata",
  phrase: "frase",
  broad: "ampla",
};

export const matchTypeClasses: Record<MatchType, string> = {
  exact: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  phrase: "bg-sky-50 text-sky-700 ring-sky-200",
  broad: "bg-zinc-100 text-zinc-600 ring-zinc-200",
};

export function matchNotation(term: string, matchType: MatchType): string {
  if (matchType === "exact") return `[${term}]`;
  if (matchType === "phrase") return `"${term}"`;
  return term;
}

export const intentLabel: Record<KeywordIntent, string> = {
  alta: "alta",
  media: "média",
  baixa: "baixa",
};

export const intentClasses: Record<KeywordIntent, string> = {
  alta: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  media: "bg-amber-50 text-amber-800 ring-amber-200",
  baixa: "bg-zinc-100 text-zinc-600 ring-zinc-200",
};

export const keywordStatusLabel: Record<KeywordStatus, string> = {
  novo: "novo",
  ativo: "ativo",
  pausado: "pausado",
  negativo: "negativa",
};

export const keywordStatusClasses: Record<KeywordStatus, string> = {
  novo: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  ativo: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  pausado: "bg-zinc-100 text-zinc-500 ring-zinc-200",
  negativo: "bg-rose-50 text-rose-700 ring-rose-200",
};

export const organicPlatformLabel: Record<OrganicPlatform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
};

export const organicPlatformClasses: Record<OrganicPlatform, string> = {
  instagram: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200",
  facebook: "bg-blue-50 text-blue-700 ring-blue-200",
  tiktok: "bg-zinc-900 text-white ring-zinc-700",
};

export const organicFormatLabel: Record<OrganicFormat, string> = {
  reels: "Reels",
  carrossel: "Carrossel",
  stories: "Stories",
  feed: "Feed",
  video: "Vídeo",
};

export const organicPillarLabel: Record<OrganicPillar, string> = {
  descoberta: "Descoberta",
  utilidade: "Utilidade",
  prova: "Prova social",
  produto: "Produto",
};

export const organicPillarClasses: Record<OrganicPillar, string> = {
  descoberta: "bg-sky-50 text-sky-700 ring-sky-200",
  utilidade: "bg-amber-50 text-amber-800 ring-amber-200",
  prova: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  produto: "bg-indigo-50 text-indigo-700 ring-indigo-200",
};

export const organicItemStatusLabel: Record<OrganicItemStatus, string> = {
  pronto: "pronto",
  editar: "editar",
  gravar: "gravar",
};

export const organicItemStatusClasses: Record<OrganicItemStatus, string> = {
  pronto: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  editar: "bg-sky-50 text-sky-700 ring-sky-200",
  gravar: "bg-amber-50 text-amber-800 ring-amber-200",
};
