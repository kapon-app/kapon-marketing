import { isPending } from "@/lib/format";
import { policy } from "@/lib/mock-data";
import type { DiffGroup, Proposal } from "@/lib/types";
import {
  buildRemotePlan,
  getExecutionMode,
  getGoogleAdsConfig,
  runRemoteMutations,
  type GoogleAdsConfig,
} from "./google-ads";
import {
  buildOrganicOperations,
  getOrganicExecutionMode,
  isOrganicProposal,
  organicPackageId,
  previewOrganicPlan,
  runOrganicChecks,
} from "./organic";
import { publishOrganicItem } from "./social";
import type {
  DryRunCheck,
  ExecutionMode,
  ExecutionOperation,
  ExecutionPreview,
  ExecutionRecord,
  ExecutionStatus,
  SocialConnection,
  StoredProposal,
} from "./types";

const CUSTOMER_FALLBACK = "4821173096";

/**
 * Traduz o diff da proposta em operações executáveis.
 * A simulação usa todas; o adaptador live só mapeia verba e status de palavra-chave.
 */
export function buildOperations(proposal: Proposal): ExecutionOperation[] {
  return proposal.diff.map((group, index) => ({
    id: `op_${index + 1}`,
    kind: `${entityToKind(group)}.${group.op}`,
    entity: group.name,
    op: group.op,
    fields: Object.fromEntries(
      group.fields.map((field) => [field.label, field.to ?? field.from ?? null]),
    ),
    changes: group.fields.map((field) => ({
      label: field.label,
      from: field.from,
      to: field.to,
      deltaPct: field.deltaPct,
      sensitive: field.sensitive,
    })),
  }));
}

/**
 * Prévia do plano de mutações para o aprovador ver o que será enviado
 * (ou validado) antes de aprovar. Nunca faz chamadas de rede.
 */
export function previewExecutionPlan(proposal: Proposal): ExecutionPreview {
  if (isOrganicProposal(proposal)) {
    return previewOrganicPlan(proposal);
  }

  const config = getGoogleAdsConfig();
  const operations = buildOperations(proposal);
  const plan = buildRemotePlan(proposal, operations, config);

  return {
    mode: config.mode,
    mutations: plan.mutations.map((mutation) => ({
      phase: mutation.phase,
      label: mutation.label,
      endpoint: mutation.endpoint,
      externalId: mutation.externalId,
    })),
    warnings: plan.warnings,
    unsupported: plan.unsupported,
    covered: plan.covered,
  };
}

/**
 * Modo usado na chave de idempotência. Cada canal tem seu próprio adaptador:
 * Google usa GOOGLE_ADS_MODE; orgânico usa ORGANIC_PUBLISH_MODE.
 */
export function getProposalExecutionMode(proposal: Proposal): ExecutionMode {
  return isOrganicProposal(proposal)
    ? getOrganicExecutionMode()
    : getExecutionMode();
}

export async function executeProposal(
  proposal: StoredProposal,
  connections?: SocialConnection[],
): Promise<ExecutionRecord> {
  const startedAt = new Date().toISOString();

  if (isOrganicProposal(proposal)) {
    return executeOrganicProposal(proposal, startedAt, connections);
  }

  const config = getGoogleAdsConfig();
  const operations = buildOperations(proposal);
  const plan = buildRemotePlan(proposal, operations, config);
  const baseChecks = runDryRunChecks(proposal, operations, plan, config);

  const finish = (
    status: ExecutionStatus,
    extraChecks: DryRunCheck[],
    externalIds: string[],
    error?: string,
  ): ExecutionRecord => ({
    id: createExecutionId(),
    proposalId: proposal.id,
    proposalVersion: proposal.version,
    mode: config.mode,
    status,
    operations,
    checks: [...baseChecks, ...extraChecks],
    externalIds,
    startedAt,
    finishedAt: new Date().toISOString(),
    error,
    idempotencyKey: `${proposal.id}:${proposal.version}:${config.mode}`,
  });

  const failed = baseChecks.filter((check) => check.status === "fail");
  if (failed.length > 0) {
    return finish(
      "FAILED",
      [],
      [],
      failed.map((check) => check.detail ?? check.label).join(" · "),
    );
  }

  try {
    if (config.mode === "simulate") {
      return finish(
        "EXECUTED",
        [
          {
            key: "apply",
            label: "Aplicação simulada",
            status: "pass",
            detail: `Nenhuma chamada real foi enviada ao Google Ads. Plano com ${plan.mutations.length} mutação(ões) pronto para validate/live.`,
          },
        ],
        simulatedExternalIds(operations, config),
      );
    }

    if (plan.unsupported.length > 0) {
      throw new Error(plan.unsupported.join(" "));
    }

    const validated = await runRemoteMutations(config, plan.mutations, true);
    const checks: DryRunCheck[] = [
      {
        key: "dry-run",
        label: "Dry-run Google Ads",
        status: "pass",
        detail: `${validated.length} mutação(ões) validadas com validateOnly.`,
      },
      ...plan.warnings.map((warning, index) => ({
        key: `mapping-warning-${index + 1}`,
        label: "Mapeamento",
        status: "warn" as const,
        detail: warning,
      })),
    ];

    if (config.mode === "validate") {
      return finish("DRY_RUN_PASSED", checks, []);
    }

    const applied = await runRemoteMutations(config, plan.mutations, false);
    return finish(
      "EXECUTED",
      [
        ...checks,
        {
          key: "apply",
          label: "Aplicação live",
          status: "pass",
          detail: `${applied.length} mutação(ões) aplicadas na conta Google Ads.`,
        },
      ],
      applied.map((result) => result.externalId),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha desconhecida";
    return finish(
      "FAILED",
      [
        {
          key: "execution",
          label: "Execução",
          status: "fail",
          detail: message,
        },
      ],
      [],
      message,
    );
  }
}

/**
 * Execução orgânica: monta o pacote de publicação por item e registra a
 * entrega. Em `manual` nada é publicado; em `live` cada item é publicado pela
 * API da plataforma usando a conexão OAuth salva.
 */
async function executeOrganicProposal(
  proposal: StoredProposal,
  startedAt: string,
  connections?: SocialConnection[],
): Promise<ExecutionRecord> {
  const mode = getOrganicExecutionMode();
  const operations = buildOrganicOperations(proposal);
  const preview = previewOrganicPlan(proposal);
  const baseChecks = runOrganicChecks(proposal, operations, preview);
  const items = proposal.organic?.items ?? [];

  const finish = (
    status: ExecutionStatus,
    extraChecks: DryRunCheck[],
    externalIds: string[],
    error?: string,
    published?: ExecutionRecord["published"],
  ): ExecutionRecord => ({
    id: createExecutionId(),
    proposalId: proposal.id,
    proposalVersion: proposal.version,
    mode,
    status,
    operations,
    checks: [...baseChecks, ...extraChecks],
    externalIds,
    published,
    startedAt,
    finishedAt: new Date().toISOString(),
    error,
    idempotencyKey: `${proposal.id}:${proposal.version}:${mode}`,
  });

  const failed = baseChecks.filter((check) => check.status === "fail");
  if (failed.length > 0) {
    return finish(
      "FAILED",
      [],
      [],
      failed.map((check) => check.detail ?? check.label).join(" · "),
    );
  }

  const packageIds = items.map((item) => organicPackageId(proposal, item));

  if (mode === "simulate") {
    return finish(
      "EXECUTED",
      [
        {
          key: "apply",
          label: "Pacote simulado",
          status: "pass",
          detail: `Simulação: ${items.length} pacote(s) de publicação foram montados, mas nada será entregue.`,
        },
      ],
      packageIds,
    );
  }

  if (mode === "manual") {
    return finish(
      "EXECUTED",
      [
        {
          key: "package",
          label: "Pacote de publicação",
          status: "pass",
          detail: `${items.length} item(ns) prontos com gancho, legenda, hashtags, CTA, link e ativo.`,
        },
        {
          key: "publish",
          label: "Publicação",
          status: "warn",
          detail:
            "Entrega manual: nada foi publicado automaticamente. Use o pacote no Instagram/TikTok e registre o link do post para medir.",
        },
      ],
      packageIds,
    );
  }

  // live: publica cada item pela API da plataforma conectada.
  const publishedIds: string[] = [];
  const publishChecks: DryRunCheck[] = [];
  const published: NonNullable<ExecutionRecord["published"]> = [];

  for (const item of items) {
    const platform = item.platform === "facebook" ? "instagram" : item.platform;
    const connection = connections?.find(
      (candidate) => candidate.platform === platform,
    );

    if (!connection) {
      publishChecks.push({
        key: `connection-${item.id}`,
        label: `Publicação · ${item.id}`,
        status: "fail",
        detail: `Nenhuma conexão ativa para ${platform}. Conecte a conta em /conexoes.`,
      });
      continue;
    }

    if (
      connection.expiresAt &&
      new Date(connection.expiresAt).getTime() < Date.now()
    ) {
      publishChecks.push({
        key: `connection-${item.id}`,
        label: `Publicação · ${item.id}`,
        status: "fail",
        detail: `Token de ${platform} expirado em ${connection.expiresAt}. Reconecte a conta.`,
      });
      continue;
    }

    if (!item.assetUrl) {
      publishChecks.push({
        key: `asset-${item.id}`,
        label: `Publicação · ${item.id}`,
        status: "warn",
        detail: `Item sem mídia final; envie o ativo para publicar por API.`,
      });
      continue;
    }

    try {
      const result = await publishOrganicItem(connection, item);
      publishedIds.push(result.externalId);
      if (result.url) {
        published.push({
          itemId: item.id,
          platform: item.platform,
          postUrl: result.url,
          externalId: result.externalId,
        });
      }
      publishChecks.push({
        key: `publish-${item.id}`,
        label: `Publicação · ${item.id}`,
        status: "pass",
        detail: result.url
          ? `Publicado em ${result.url}`
          : `Publicado via API (${result.externalId}).`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Falha desconhecida na publicação.";
      publishChecks.push({
        key: `publish-${item.id}`,
        label: `Publicação · ${item.id}`,
        status: "fail",
        detail: message,
      });
    }
  }

  const failures = publishChecks.filter((check) => check.status === "fail");
  if (failures.length > 0) {
    return finish(
      "FAILED",
      publishChecks,
      publishedIds,
      failures.map((check) => check.detail ?? check.label).join(" · "),
      published,
    );
  }

  return finish("EXECUTED", publishChecks, publishedIds, undefined, published);
}

function runDryRunChecks(
  proposal: StoredProposal,
  operations: ExecutionOperation[],
  plan: ReturnType<typeof buildRemotePlan>,
  config: GoogleAdsConfig,
): DryRunCheck[] {
  const checks: DryRunCheck[] = [];

  checks.push({
    key: "mode",
    label: "Modo de execução",
    status: config.mode === "simulate" ? "pass" : "warn",
    detail:
      config.mode === "simulate"
        ? "Simulação local: nenhum gasto real."
        : config.mode === "validate"
          ? "Dry-run na Google Ads API (validateOnly). Nada é publicado."
          : "Modo live: as mutações serão publicadas após o dry-run.",
  });

  const approvedForExecution =
    isPending(proposal.status) ||
    proposal.status === "APPROVED" ||
    proposal.status === "AUTO_APPROVED";

  checks.push({
    key: "status",
    label: "Status da proposta",
    status: approvedForExecution ? "pass" : "fail",
    detail: approvedForExecution
      ? "Proposta liberada para execução."
      : `Proposta não está liberada para execução (${proposal.status}).`,
  });

  const failedChecks = proposal.checks.filter((check) => check.status === "fail");
  checks.push({
    key: "proposal-checks",
    label: "Checagens da proposta",
    status: failedChecks.length > 0 ? "fail" : "pass",
    detail:
      failedChecks.length > 0
        ? `${failedChecks.length} checagem(ns) falharam: ${failedChecks
            .map((check) => check.label)
            .join(", ")}.`
        : `${proposal.checks.length} checagens sem falha.`,
  });

  const expiredAt = new Date(proposal.expiresAt).getTime();
  checks.push({
    key: "expiry",
    label: "Prazo da proposta",
    status: expiredAt < Date.now() ? "fail" : "pass",
    detail:
      expiredAt < Date.now()
        ? "Proposta expirada; regenere antes de executar."
        : "Dentro do prazo de aprovação.",
  });

  checks.push({
    key: "kill-switch",
    label: "Kill switch",
    status: policy.killSwitch ? "fail" : "pass",
    detail: policy.killSwitch
      ? "Kill switch global ativo."
      : "Kill switch desligado.",
  });

  checks.push(...budgetChecks(operations));
  checks.push(...cpcChecks(operations));

  const mappingStatus =
    plan.unsupported.length === 0 ? "pass" : config.mode === "simulate" ? "warn" : "fail";
  checks.push({
    key: "mapping",
    label: "Mapeamento Google Ads",
    status: mappingStatus,
    detail:
      plan.unsupported.length === 0
        ? `${plan.mutations.length} mutação(ões) pronta(s) para a API.`
        : `${plan.mutations.length} mutação(ões) pronta(s) · ${plan.unsupported.length} pendência(s) de sincronização: ${plan.unsupported.join(" ")}`,
  });

  for (const [index, warning] of plan.warnings.entries()) {
    checks.push({
      key: `mapping-warning-${index + 1}`,
      label: "Aviso de mapeamento",
      status: "warn",
      detail: warning,
    });
  }

  for (const [index, covered] of plan.covered.entries()) {
    checks.push({
      key: `covered-${index + 1}`,
      label: "Coberto pela campanha",
      status: "pass",
      detail: `"${covered}" é criado dentro do plano da campanha.`,
    });
  }

  if (config.mode !== "simulate") {
    if (config.missing.length > 0) {
      checks.push({
        key: "credentials",
        label: "Credenciais Google Ads",
        status: "fail",
        detail: `Variáveis ausentes: ${config.missing.join(", ")}.`,
      });
    } else {
      checks.push({
        key: "credentials",
        label: "Credenciais Google Ads",
        status: "pass",
        detail:
          "OAuth e customer ID configurados. O nível de acesso vem do projeto Google Cloud do OAuth client; o developer token é um placeholder (o valor é ignorado, mas o header é exigido pela v26).",
      });
    }
  }

  return checks;
}

function budgetChecks(operations: ExecutionOperation[]): DryRunCheck[] {
  const highSeason = [11, 0, 1].includes(new Date().getMonth());
  const limit = highSeason ? policy.highSeasonDailyBrl : policy.maxDailyCampaignBrl;
  const checks: DryRunCheck[] = [];
  let found = false;

  for (const operation of operations) {
    if (operation.kind !== "campaign.create" && operation.kind !== "campaign.update") {
      continue;
    }

    const budgetChange = operation.changes.find((change) => change.label === "Verba diária");
    const budget = parseBrl(operation.fields["Verba diária"]);
    if (budget === undefined) continue;

    found = true;
    checks.push({
      key: `budget-${operation.id}`,
      label: `Verba · ${operation.entity}`,
      status: budget <= limit ? "pass" : "fail",
      detail: `${formatBrl(budget)}/dia contra teto de ${formatBrl(limit)}/dia${
        highSeason ? " (alta temporada)" : ""
      }.`,
    });

    if (
      budgetChange?.deltaPct !== undefined &&
      budgetChange.deltaPct > policy.maxBudgetDeltaPct
    ) {
      checks.push({
        key: `budget-delta-${operation.id}`,
        label: `Variação · ${operation.entity}`,
        status: "fail",
        detail: `Variação de ${budgetChange.deltaPct}% acima do máximo de ${policy.maxBudgetDeltaPct}%.`,
      });
    } else if (budgetChange?.deltaPct !== undefined) {
      checks.push({
        key: `budget-delta-${operation.id}`,
        label: `Variação · ${operation.entity}`,
        status: "pass",
        detail: `Variação de ${budgetChange.deltaPct}% dentro do limite de ${policy.maxBudgetDeltaPct}%.`,
      });
    }
  }

  if (!found) {
    checks.push({
      key: "budget",
      label: "Verba",
      status: "pass",
      detail: "Sem alteração de verba nesta proposta.",
    });
  }

  return checks;
}

function cpcChecks(operations: ExecutionOperation[]): DryRunCheck[] {
  const checks: DryRunCheck[] = [];

  for (const operation of operations) {
    for (const change of operation.changes) {
      if (!change.label.toLowerCase().includes("cpc")) continue;
      const value = parseBrl(change.to);
      if (value === undefined) continue;
      checks.push({
        key: `cpc-${operation.id}-${change.label}`,
        label: `CPC · ${operation.entity}`,
        status: value <= policy.maxCpcBrl ? "pass" : "fail",
        detail: `${formatBrl(value, true)} contra teto de ${formatBrl(policy.maxCpcBrl, true)}.`,
      });
    }
  }

  return checks;
}

function entityToKind(group: DiffGroup): string {
  if (group.entity === "campanha") return "campaign";
  if (group.entity === "conjunto") return "ad_group";
  if (group.entity === "palavra-chave") return "keyword";
  return "ad";
}

function simulatedExternalIds(
  operations: ExecutionOperation[],
  config: GoogleAdsConfig,
): string[] {
  const customerId = config.customerId || CUSTOMER_FALLBACK;
  return operations.map((operation, index) => {
    const suffix = String(8000 + index);
    if (operation.kind.startsWith("campaign.")) {
      return `customers/${customerId}/campaigns/sim_${suffix}`;
    }
    if (operation.kind.startsWith("ad_group.")) {
      return `customers/${customerId}/adGroups/sim_${suffix}`;
    }
    if (operation.kind.startsWith("keyword.")) {
      return `customers/${customerId}/adGroupCriteria/sim_${suffix}`;
    }
    return `customers/${customerId}/adGroupAds/sim_${suffix}`;
  });
}

function createExecutionId(): string {
  return `exec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function parseBrl(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return undefined;

  const normalized = value
    .replace(/R\$\s*/i, "")
    .replace(/\./g, "")
    .replace(",", ".")
    .trim();
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function formatBrl(value: number, cents = false): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(value);
}
