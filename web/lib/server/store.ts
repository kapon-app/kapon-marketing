import { isPending } from "@/lib/format";
import { policy, proposals as seedProposals } from "@/lib/mock-data";
import {
  generateContentProposal,
  type ContentFocus,
} from "./content-generator";
import { executeProposal, getProposalExecutionMode } from "./execution";
import { backupStateText, readStateText, withStateLock, writeStateText } from "./state-storage";
import type { Proposal } from "@/lib/types";
import type {
  ContentPublication,
  DecisionInput,
  DecisionResult,
  ExecutionRecord,
  PublicationInput,
  SocialConnection,
  SocialPlatform,
  StoredProposal,
} from "./types";

const SCHEMA_VERSION = 1;

interface StoreState {
  schemaVersion: number;
  proposals: StoredProposal[];
  executions: ExecutionRecord[];
  publications: ContentPublication[];
  connections: SocialConnection[];
}

/**
 * A demo usa um JSON como fonte da verdade (arquivo local em dev, Vercel Blob
 * em serverless). Não mantemos cache em memória porque, no dev server, páginas e
 * route handlers têm grafos de módulo separados — um cache por módulo deixaria a
 * UI desatualizada após aprovar.
 */

export class DecisionError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly detail?: unknown,
  ) {
    super(message);
    this.name = "DecisionError";
  }
}

export async function listProposals(): Promise<StoredProposal[]> {
  const state = await loadState();
  return [...state.proposals].sort(
    (a, b) => b.priorityScore - a.priorityScore,
  );
}

export async function getProposalById(
  id: string,
): Promise<StoredProposal | undefined> {
  const state = await loadState();
  return state.proposals.find((proposal) => proposal.id === id);
}

export interface CreateContentProposalInput {
  items?: number;
  focus?: ContentFocus;
}

/**
 * Cria um novo ciclo orgânico a partir do gerador editorial. A proposta entra
 * como PENDING e passa pelo mesmo fluxo de aprovação/execução das demais.
 */
async function createContentProposalUnlocked(
  input: CreateContentProposalInput = {},
): Promise<StoredProposal> {
  const state = await loadState();
  const id = nextProposalId(state.proposals);
  const existingHooks = state.proposals.flatMap((proposal) =>
    (proposal.organic?.items ?? []).map((item) => item.hook),
  );

  const generated = generateContentProposal({
    id,
    items: input.items,
    focus: input.focus,
    existingHooks,
    campaignCode: id.toLowerCase(),
  });

  const stored = toStoredProposal(generated, Date.now());
  appendAudit(
    stored,
    "sistema",
    "Proposta gerada",
    `${generated.organic?.items.length ?? 0} peças · foco ${input.focus ?? "equilibrado"}`,
  );

  state.proposals.unshift(stored);
  await persist(state);
  return stored;
}

function nextProposalId(proposals: StoredProposal[]): string {
  const max = proposals.reduce((acc, proposal) => {
    const value = Number(proposal.id.replace(/\D/g, ""));
    return Number.isFinite(value) ? Math.max(acc, value) : acc;
  }, 1000);
  return `P-${max + 1}`;
}

export async function listExecutions(): Promise<ExecutionRecord[]> {
  const state = await loadState();
  return [...state.executions].sort((a, b) =>
    b.finishedAt.localeCompare(a.finishedAt),
  );
}

export async function listExecutionsForProposal(
  id: string,
): Promise<ExecutionRecord[]> {
  const executions = await listExecutions();
  return executions.filter((execution) => execution.proposalId === id);
}

export async function listPublications(): Promise<ContentPublication[]> {
  const state = await loadState();
  return [...state.publications].sort((a, b) =>
    b.recordedAt.localeCompare(a.recordedAt),
  );
}

export async function listPublicationsForProposal(
  id: string,
): Promise<ContentPublication[]> {
  const publications = await listPublications();
  return publications.filter((publication) => publication.proposalId === id);
}

export async function listSocialConnections(): Promise<SocialConnection[]> {
  const state = await loadState();
  return [...state.connections];
}

export async function getSocialConnection(
  platform: SocialPlatform,
): Promise<SocialConnection | undefined> {
  const state = await loadState();
  return state.connections.find(
    (connection) => connection.platform === platform,
  );
}

/** Salva (ou substitui) a conexão de uma plataforma. O token já chega cifrado. */
async function upsertSocialConnectionUnlocked(
  connection: SocialConnection,
): Promise<SocialConnection> {
  const state = await loadState();
  state.connections = state.connections.filter(
    (item) => item.platform !== connection.platform,
  );
  state.connections.push(connection);
  await persist(state);
  return connection;
}

async function removeSocialConnectionUnlocked(
  platform: SocialPlatform,
): Promise<boolean> {
  const state = await loadState();
  const before = state.connections.length;
  state.connections = state.connections.filter(
    (connection) => connection.platform !== platform,
  );
  if (state.connections.length === before) return false;
  await persist(state);
  return true;
}

/**
 * Registra uma publicação manual. A proposta precisa estar executada e o item
 * precisa existir no calendário — assim o link real fica ligado ao pacote
 * aprovado, e não a uma planilha paralela.
 */
async function recordPublicationUnlocked(
  input: PublicationInput,
): Promise<{ publication: ContentPublication; proposal: StoredProposal }> {
  const state = await loadState();
  const proposal = state.proposals.find((item) => item.id === input.proposalId);

  if (!proposal) {
    throw new DecisionError("NOT_FOUND", 404, "Proposta não encontrada.");
  }

  if (!proposal.organic) {
    throw new DecisionError(
      "NOT_ORGANIC",
      400,
      "Esta proposta não é de conteúdo orgânico.",
    );
  }

  if (proposal.status !== "EXECUTED") {
    throw new DecisionError(
      "NOT_EXECUTED",
      409,
      "Aprove e execute a proposta antes de registrar a publicação.",
    );
  }

  const item = proposal.organic.items.find((content) => content.id === input.itemId);
  if (!item) {
    throw new DecisionError(
      "ITEM_NOT_FOUND",
      404,
      "Item de conteúdo não encontrado no calendário.",
    );
  }

  const postUrl = input.postUrl.trim();
  if (!/^https?:\/\/\S+$/i.test(postUrl)) {
    throw new DecisionError(
      "INVALID_URL",
      400,
      "Informe uma URL válida do post publicado (http ou https).",
    );
  }

  const existing = state.publications.find(
    (publication) =>
      publication.proposalId === input.proposalId &&
      publication.itemId === input.itemId,
  );

  if (existing) {
    throw new DecisionError(
      "ALREADY_PUBLISHED",
      409,
      "Este item já tem uma publicação registrada.",
      { publication: existing },
    );
  }

  const actor = sanitizeActor(input.actor);
  const now = new Date().toISOString();
  const publication: ContentPublication = {
    id: `pub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    proposalId: proposal.id,
    proposalVersion: proposal.version,
    itemId: item.id,
    platform: item.platform,
    postUrl,
    publishedAt: now,
    recordedAt: now,
    actor,
    ...(input.note?.trim() ? { note: input.note.trim() } : {}),
  };

  state.publications.unshift(publication);
  proposal.updatedAt = now;
  appendAudit(
    proposal,
    actor,
    "Publicação registrada",
    `${item.id} · ${item.platform} · ${postUrl}`,
  );
  await persist(state);

  return { publication, proposal };
}

/**
 * Anexa (ou remove) a mídia final de um item do calendário. É o `assetUrl` que
 * a publicação via API usa: a plataforma baixa o arquivo dessa URL.
 */
async function setItemAssetUrlUnlocked(input: {
  proposalId: string;
  itemId: string;
  assetUrl: string | null;
  actor?: string;
}): Promise<{ proposal: StoredProposal; previousUrl?: string }> {
  const state = await loadState();
  const proposal = state.proposals.find((item) => item.id === input.proposalId);

  if (!proposal) {
    throw new DecisionError("NOT_FOUND", 404, "Proposta não encontrada.");
  }

  if (!proposal.organic) {
    throw new DecisionError(
      "NOT_ORGANIC",
      400,
      "Esta proposta não é de conteúdo orgânico.",
    );
  }

  const item = proposal.organic.items.find((content) => content.id === input.itemId);
  if (!item) {
    throw new DecisionError(
      "ITEM_NOT_FOUND",
      404,
      "Item de conteúdo não encontrado no calendário.",
    );
  }

  if (input.assetUrl !== null && !/^https?:\/\/\S+$/i.test(input.assetUrl)) {
    throw new DecisionError(
      "INVALID_URL",
      400,
      "A URL do ativo precisa ser http ou https.",
    );
  }

  const previousUrl = item.assetUrl;
  if (input.assetUrl === null) {
    delete item.assetUrl;
  } else {
    item.assetUrl = input.assetUrl;
  }

  const actor = sanitizeActor(input.actor);
  proposal.updatedAt = new Date().toISOString();
  appendAudit(
    proposal,
    actor,
    input.assetUrl ? "Mídia anexada" : "Mídia removida",
    `${item.id} · ${input.assetUrl ?? previousUrl ?? "sem ativo"}`,
  );
  await persist(state);

  return { proposal, previousUrl };
}

async function decideProposalUnlocked(
  input: DecisionInput,
): Promise<DecisionResult> {
  const state = await loadState();
  const proposal = state.proposals.find((item) => item.id === input.id);

  if (!proposal) {
    throw new DecisionError("NOT_FOUND", 404, "Proposta não encontrada.");
  }

  if (input.version !== undefined && input.version !== proposal.version) {
    throw new DecisionError(
      "VERSION_MISMATCH",
      409,
      "Proposta desatualizada. Recarregue antes de decidir.",
      { currentVersion: proposal.version },
    );
  }

  if (policy.killSwitch) {
    throw new DecisionError(
      "KILL_SWITCH",
      423,
      "Kill switch global ativo. Nenhuma escrita é permitida.",
    );
  }

  const actor = sanitizeActor(input.actor);
  const nowIso = new Date().toISOString();

  if (input.action === "request-changes") {
    await assertPending(proposal, state);
    const comment = input.comment?.trim();
    if (!comment) {
      throw new DecisionError(
        "COMMENT_REQUIRED",
        400,
        "Descreva o ajuste desejado para devolver a proposta.",
      );
    }
    proposal.status = "CHANGES_REQUESTED";
    proposal.updatedAt = nowIso;
    appendAudit(proposal, actor, "Ajustes solicitados", comment);
    await persist(state);
    return { proposal };
  }

  if (input.action === "reject") {
    await assertPending(proposal, state);
    proposal.status = "REJECTED";
    proposal.updatedAt = nowIso;
    const reason = input.reason?.trim() || "other";
    appendAudit(
      proposal,
      actor,
      "Proposta rejeitada",
      `motivo: ${reason}${input.comment ? ` · ${input.comment}` : ""}`,
    );
    await persist(state);
    return { proposal };
  }

  if (input.action !== "approve") {
    throw new DecisionError("INVALID_ACTION", 400, "Ação inválida.");
  }

  await assertApprovable(proposal, state);

  const failedChecks = proposal.checks.filter((check) => check.status === "fail");
  if (failedChecks.length > 0) {
    throw new DecisionError(
      "CHECKS_FAILED",
      422,
      `Checagens com falha: ${failedChecks.map((check) => check.label).join(", ")}.`,
    );
  }

  if (proposal.requiresDual && proposal.approvalCount < 1) {
    proposal.approvalCount = 1;
    proposal.status = "APPROVING";
    proposal.updatedAt = nowIso;
    appendAudit(
      proposal,
      actor,
      "Aprovação 1/2 registrada",
      input.comment?.trim() || undefined,
    );
    await persist(state);
    return { proposal };
  }

  proposal.status = "APPROVED";
  proposal.updatedAt = nowIso;
  appendAudit(
    proposal,
    actor,
    "Aprovação final registrada",
    input.comment?.trim() || undefined,
  );
  await persist(state);

  const idempotencyKey = `${proposal.id}:${proposal.version}:${getProposalExecutionMode(proposal)}`;
  const existing = state.executions.find(
    (item) => item.idempotencyKey === idempotencyKey && item.status !== "FAILED",
  );

  if (existing) {
    proposal.executionIds = Array.from(
      new Set([...proposal.executionIds, existing.id]),
    );
    proposal.status =
      existing.status === "DRY_RUN_PASSED" ? "APPROVED" : "EXECUTED";
    proposal.updatedAt = new Date().toISOString();
    appendAudit(
      proposal,
      "executor",
      "Execução idempotente reaproveitada",
      `${existing.id} · chave ${idempotencyKey}`,
    );
    await persist(state);
    return { proposal, execution: existing };
  }

  const execution = await executeProposal(proposal, state.connections);
  state.executions.unshift(execution);
  proposal.executionIds = [...proposal.executionIds, execution.id];

  appendAudit(
    proposal,
    "executor",
    execution.status === "FAILED"
      ? "Execução falhou"
      : execution.status === "DRY_RUN_PASSED"
        ? "Dry-run validado"
        : execution.mode === "manual"
          ? "Pacote de publicação gerado"
          : execution.mode === "simulate"
            ? "Execução simulada concluída"
            : "Execução live concluída",
    `${execution.id} · modo ${execution.mode} · ${execution.checks.length} checagens`,
  );

  proposal.status =
    execution.status === "FAILED"
      ? "EXECUTION_FAILED"
      : execution.status === "DRY_RUN_PASSED"
        ? "APPROVED"
        : "EXECUTED";
  proposal.updatedAt = new Date().toISOString();

  // Posts publicados por API viram registro de publicação: o link real passa a
  // aparecer no calendário, na auditoria e na distribuição.
  for (const entry of execution.published ?? []) {
    const exists = state.publications.some(
      (publication) =>
        publication.proposalId === proposal.id &&
        publication.itemId === entry.itemId,
    );
    if (exists) continue;

    state.publications.unshift({
      id: `pub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      proposalId: proposal.id,
      proposalVersion: proposal.version,
      itemId: entry.itemId,
      platform: entry.platform,
      postUrl: entry.postUrl,
      publishedAt: execution.finishedAt,
      recordedAt: execution.finishedAt,
      actor: "executor",
      note: `Publicação via API · ${execution.id}`,
    });
    appendAudit(
      proposal,
      "executor",
      "Publicação registrada",
      `${entry.itemId} · ${entry.platform} · ${entry.postUrl}`,
    );
  }

  await persist(state);
  return { proposal, execution };
}

async function assertPending(
  proposal: StoredProposal,
  state: StoreState,
): Promise<void> {
  if (proposal.status === "EXPIRED") {
    throw new DecisionError("EXPIRED", 410, "Proposta expirada; regenere antes de decidir.");
  }

  if (!isPending(proposal.status)) {
    throw new DecisionError(
      "NOT_PENDING",
      409,
      `Proposta não está pendente (${proposal.status}).`,
    );
  }

  if (new Date(proposal.expiresAt).getTime() < Date.now()) {
    proposal.status = "EXPIRED";
    proposal.updatedAt = new Date().toISOString();
    appendAudit(proposal, "sistema", "Proposta expirada", "SLA de aprovação estourado");
    await persist(state);
    throw new DecisionError("EXPIRED", 410, "Proposta expirada; regenere antes de decidir.");
  }
}

/**
 * Aprovar é permitido para propostas pendentes e para propostas cuja última
 * execução falhou — uma falha de API/rede precisa poder ser tentada de novo
 * sem regenerar a proposta inteira.
 */
async function assertApprovable(
  proposal: StoredProposal,
  state: StoreState,
): Promise<void> {
  // Retry após falha e nova execução em outro modo (a chave de idempotência
  // inclui o modo, então um dry-run aprovado pode virar execução live).
  if (
    proposal.status === "EXECUTION_FAILED" ||
    proposal.status === "APPROVED"
  ) {
    if (new Date(proposal.expiresAt).getTime() < Date.now()) {
      proposal.status = "EXPIRED";
      proposal.updatedAt = new Date().toISOString();
      appendAudit(proposal, "sistema", "Proposta expirada", "SLA de aprovação estourado");
      await persist(state);
      throw new DecisionError("EXPIRED", 410, "Proposta expirada; regenere antes de decidir.");
    }
    return;
  }

  await assertPending(proposal, state);
}

function appendAudit(
  proposal: StoredProposal,
  actor: string,
  action: string,
  detail?: string,
): void {
  proposal.audit = [
    ...proposal.audit,
    {
      at: formatNow(),
      actor,
      action,
      ...(detail ? { detail } : {}),
    },
  ];
}

function sanitizeActor(value: string | undefined): string {
  const actor = (value ?? "Luciano").trim();
  return actor.slice(0, 60) || "Luciano";
}

function formatNow(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());
}

async function loadState(): Promise<StoreState> {
  let text: string | null;

  try {
    text = await readStateText();
  } catch {
    // Nunca semear por cima de uma leitura que falhou: o estado real pode
    // existir e uma sobrescrita apagaria propostas, conexões e histórico.
    throw new Error("STATE_READ_FAILED");
  }

  if (text) {
    let parsed: StoreState;
    try {
      parsed = JSON.parse(text) as StoreState;
    } catch {
      throw new Error("STATE_CORRUPT");
    }

    if (
      parsed?.schemaVersion !== SCHEMA_VERSION ||
      !Array.isArray(parsed.proposals) ||
      !Array.isArray(parsed.executions)
    ) {
      throw new Error("STATE_INVALID");
    }

    let changed = false;
    if (!Array.isArray(parsed.publications)) {
      parsed.publications = [];
      changed = true;
    }
    if (!Array.isArray(parsed.connections)) {
      parsed.connections = [];
      changed = true;
    }
    const merged = mergeMissingSeeds(parsed);
    if (merged.changed || changed) await persist(merged.state);
    return merged.state;
  }

  const seeded = seedState();
  await persist(seeded);
  return seeded;
}

function seedState(): StoreState {
  const now = Date.now();
  return {
    schemaVersion: SCHEMA_VERSION,
    proposals: seedProposals.map((proposal) => toStoredProposal(proposal, now)),
    executions: [],
    publications: [],
    connections: [],
  };
}

/**
 * O arquivo de estado é a fonte da verdade da demo. Ao adicionar propostas ao
 * seed, mesclamos apenas as que ainda não existem — assim uma aprovação/dry-run
 * já registrado não é perdido quando o produto ganha novos canais.
 */
function mergeMissingSeeds(state: StoreState): {
  state: StoreState;
  changed: boolean;
} {
  const known = new Set(state.proposals.map((proposal) => proposal.id));
  const missing = seedProposals.filter((proposal) => !known.has(proposal.id));

  if (missing.length === 0) {
    return { state, changed: false };
  }

  const now = Date.now();
  state.proposals.push(
    ...missing.map((proposal) => toStoredProposal(proposal, now)),
  );

  return { state, changed: true };
}

function toStoredProposal(proposal: Proposal, now: number): StoredProposal {
  return {
    ...structuredClone(proposal),
    version: 1,
    expiresAt: new Date(
      now + Math.max(0, proposal.expiresInHours) * 60 * 60 * 1000,
    ).toISOString(),
    approvalCount: 0,
    updatedAt: new Date(now).toISOString(),
    executionIds: [],
  };
}

async function persist(state: StoreState): Promise<void> {
  const json = `${JSON.stringify(state, null, 2)}\n`;
  await writeStateText(json);
  await backupStateText(json);
}

// Mutações passam pelo lock: ler → alterar → gravar não pode se sobrepor.
// A aprovação fica dentro do lock de propósito — evita publicar duas vezes.
export function createContentProposal(
  input: CreateContentProposalInput = {},
): Promise<StoredProposal> {
  return withStateLock(() => createContentProposalUnlocked(input));
}

export function upsertSocialConnection(
  connection: SocialConnection,
): Promise<SocialConnection> {
  return withStateLock(() => upsertSocialConnectionUnlocked(connection));
}

export function removeSocialConnection(
  platform: SocialPlatform,
): Promise<boolean> {
  return withStateLock(() => removeSocialConnectionUnlocked(platform));
}

export function recordPublication(
  input: PublicationInput,
): Promise<{ publication: ContentPublication; proposal: StoredProposal }> {
  return withStateLock(() => recordPublicationUnlocked(input));
}

export function setItemAssetUrl(input: {
  proposalId: string;
  itemId: string;
  assetUrl: string | null;
  actor?: string;
}): Promise<{ proposal: StoredProposal; previousUrl?: string }> {
  return withStateLock(() => setItemAssetUrlUnlocked(input));
}

export function decideProposal(input: DecisionInput): Promise<DecisionResult> {
  return withStateLock(() => decideProposalUnlocked(input));
}
