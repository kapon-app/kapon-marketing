import type { CheckStatus, OrganicPlatform, Proposal } from "@/lib/types";

export type ExecutionMode = "simulate" | "validate" | "live" | "manual";

export type ExecutionStatus = "EXECUTED" | "DRY_RUN_PASSED" | "FAILED";

export interface ExecutionOperation {
  id: string;
  kind: string;
  entity: string;
  op: string;
  fields: Record<string, string | number | null | undefined>;
  changes: Array<{
    label: string;
    from?: string | number | null;
    to?: string | number | null;
    deltaPct?: number;
    sensitive?: boolean;
  }>;
}

export interface DryRunCheck {
  key: string;
  label: string;
  status: CheckStatus;
  detail?: string;
}

/**
 * Prévia read-only do que a execução fará. Serve tanto para mutações da
 * Google Ads API quanto para os pacotes de publicação orgânica.
 */
export interface ExecutionPreview {
  mode: ExecutionMode;
  mutations: Array<{
    phase: string;
    label: string;
    endpoint: string;
    externalId: string;
  }>;
  warnings: string[];
  unsupported: string[];
  covered: string[];
}

export interface ExecutionRecord {
  id: string;
  proposalId: string;
  proposalVersion: number;
  mode: ExecutionMode;
  status: ExecutionStatus;
  operations: ExecutionOperation[];
  checks: DryRunCheck[];
  externalIds: string[];
  /** Posts publicados por API nesta execução (link real + item do calendário). */
  published?: Array<{
    itemId: string;
    platform: OrganicPlatform;
    postUrl: string;
    externalId: string;
  }>;
  startedAt: string;
  finishedAt: string;
  error?: string;
  idempotencyKey: string;
}

export interface StoredProposal extends Proposal {
  version: number;
  expiresAt: string;
  approvalCount: number;
  updatedAt: string;
  executionIds: string[];
}

/**
 * Registro manual de uma publicação feita fora da API (Instagram/TikTok).
 * Fecha o ciclo do modo manual: pacote aprovado → post publicado → link real.
 */
export interface ContentPublication {
  id: string;
  proposalId: string;
  proposalVersion: number;
  itemId: string;
  platform: OrganicPlatform;
  postUrl: string;
  publishedAt: string;
  recordedAt: string;
  actor: string;
  note?: string;
}

export interface PublicationInput {
  proposalId: string;
  itemId: string;
  postUrl: string;
  note?: string;
  actor?: string;
}

export type SocialPlatform = "instagram" | "tiktok";

/**
 * Conta conectada por OAuth. O token fica cifrado (`tokenCipher`) e nunca é
 * devolvido para a UI; o resumo público é `SocialConnectionSummary`.
 */
export interface SocialConnection {
  platform: SocialPlatform;
  externalId: string;
  handle: string;
  displayName?: string;
  scopes: string[];
  tokenCipher: string;
  refreshCipher?: string;
  connectedAt: string;
  expiresAt: string;
  /** Página do Facebook vinculada à conta profissional do Instagram. */
  pageId?: string;
  pageName?: string;
}

export interface SocialConnectionSummary {
  platform: SocialPlatform;
  externalId: string;
  handle: string;
  displayName?: string;
  scopes: string[];
  connectedAt: string;
  expiresAt: string;
  status: "connected" | "expired";
  pageId?: string;
  pageName?: string;
}

/** Falha de OAuth/publicação com código estável para a UI. */
export class SocialError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly detail?: unknown,
  ) {
    super(message);
    this.name = "SocialError";
  }
}

export type DecisionAction = "approve" | "request-changes" | "reject";

export interface DecisionInput {
  id: string;
  action: DecisionAction;
  comment?: string;
  reason?: string;
  actor?: string;
  version?: number;
}

export interface DecisionResult {
  proposal: StoredProposal;
  execution?: ExecutionRecord;
}
