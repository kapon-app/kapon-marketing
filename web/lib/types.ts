export type Channel = "meta" | "google" | "tiktok";

export type ProposalStatus =
  | "PENDING"
  | "APPROVING"
  | "APPROVED"
  | "AUTO_APPROVED"
  | "EXECUTING"
  | "EXECUTED"
  | "EXECUTION_FAILED"
  | "CHANGES_REQUESTED"
  | "REJECTED"
  | "EXPIRED";

export type ProposalType = "strategy" | "optimizer" | "creative" | "organic";

export type CheckStatus = "pass" | "warn" | "fail";

export type DiffOp = "create" | "update" | "delete";

export type EntityKind =
  | "campanha"
  | "conjunto"
  | "anuncio"
  | "criativo"
  | "palavra-chave";

export type MatchType = "exact" | "phrase" | "broad";

export type KeywordIntent = "alta" | "media" | "baixa";

export type KeywordStatus = "novo" | "ativo" | "pausado" | "negativo";

export interface ImpactMetric {
  label: string;
  low: number;
  high: number;
  unit: string;
  format: "number" | "currency";
}

export interface ProposalImpact {
  primary: ImpactMetric;
  secondary?: ImpactMetric;
  confidence: number;
}

export interface CheckItem {
  key: string;
  label: string;
  status: CheckStatus;
  detail?: string;
}

export interface DiffField {
  label: string;
  from?: string | number | null;
  to?: string | number | null;
  suffix?: string;
  deltaPct?: number;
  sensitive?: boolean;
}

export interface DiffGroup {
  op: DiffOp;
  entity: EntityKind;
  name: string;
  note?: string;
  fields: DiffField[];
}

export interface EvidenceItem {
  label: string;
  value: string;
}

export interface AuditEntry {
  at: string;
  actor: string;
  action: string;
  detail?: string;
}

export interface KeywordPlanRow {
  term: string;
  group: string;
  matchType: MatchType;
  volume: number;
  cpcLow: number;
  cpcHigh: number;
  intent: KeywordIntent;
  status?: KeywordStatus;
}

export interface GooglePlan {
  campaignType: string;
  account: string;
  network: string;
  locations: string;
  languages: string;
  bidStrategy: string;
  dailyBudgetBrl?: number;
  keywords: KeywordPlanRow[];
  negatives: string[];
  assets?: {
    headlines: string[];
    descriptions: string[];
  };
}

export interface CreativeVariant {
  id: string;
  headline: string;
  body: string;
  cta: string;
  format: string;
  gradient: string;
}

export type OrganicPlatform = "instagram" | "facebook" | "tiktok";

export type OrganicFormat = "reels" | "carrossel" | "stories" | "feed" | "video";

export type OrganicPillar = "descoberta" | "utilidade" | "prova" | "produto";

export type OrganicItemStatus = "pronto" | "editar" | "gravar";

export interface OrganicContentItem {
  id: string;
  platform: OrganicPlatform;
  format: OrganicFormat;
  pillar: OrganicPillar;
  /** Primeiros 2 segundos / primeira linha que param o scroll. */
  hook: string;
  caption: string;
  hashtags: string[];
  cta: string;
  link: string;
  /** Descrição do ativo necessário (arquivo, duração, proporção). */
  asset: string;
  /** URL pública do arquivo final; exigida apenas na publicação via API. */
  assetUrl?: string;
  publishAt: string;
  kpi: string;
  status: OrganicItemStatus;
}

/**
 * Plano editorial de uma proposta orgânica. A execução desta fase é manual:
 * a IA entrega o pacote pronto (texto, hashtags, link e ativo) e o humano publica.
 */
export interface OrganicPlan {
  objective: string;
  audience: string;
  cadence: string;
  mode: "manual" | "api";
  link: string;
  measurement: string[];
  items: OrganicContentItem[];
}

export interface Proposal {
  id: string;
  title: string;
  summary: string;
  channel: Channel;
  type: ProposalType;
  status: ProposalStatus;
  dailySpendBrl: number;
  geo: string;
  side: "demanda" | "oferta" | "ambos";
  impact: ProposalImpact;
  warnings: number;
  authorAgent: string;
  runId: string;
  createdAt: string;
  expiresInHours: number;
  priorityScore: number;
  autoApprovable: boolean;
  requiresDual: boolean;
  checks: CheckItem[];
  diff: DiffGroup[];
  evidence: EvidenceItem[];
  risks: string[];
  creatives?: CreativeVariant[];
  google?: GooglePlan;
  organic?: OrganicPlan;
  audit: AuditEntry[];
  /** Versão do artefato para version-lock na aprovação. */
  version?: number;
  /** Prazo absoluto de expiração (ISO), calculado no store do servidor. */
  expiresAt?: string;
  /** IDs de execuções associadas à proposta. */
  executionIds?: string[];
}

export interface CampaignRow {
  id: string;
  name: string;
  channel: Channel;
  status: "ativa" | "pausada" | "encerrada";
  dailyBudgetBrl: number;
  spend7dBrl: number;
  cpaBrl: number;
  roas: number;
  note?: string;
}

export type SearchTermStatus = "novo" | "monitorar" | "negativar";

export interface SearchTermRow {
  term: string;
  group: string;
  clicks: number;
  costBrl: number;
  conversions: number;
  status: SearchTermStatus;
}
