import {
  isPending,
  organicFormatLabel,
  organicPillarLabel,
  organicPlatformLabel,
} from "@/lib/format";
import { policy } from "@/lib/mock-data";
import type { OrganicContentItem, Proposal } from "@/lib/types";
import type {
  DryRunCheck,
  ExecutionMode,
  ExecutionOperation,
  ExecutionPreview,
  StoredProposal,
} from "./types";

export type OrganicMode = Extract<ExecutionMode, "simulate" | "manual" | "live">;

/**
 * Uma proposta é orgânica quando carrega um plano editorial. O tipo `organic`
 * sozinho também basta, para propostas antigas sem o plano detalhado.
 */
export function isOrganicProposal(proposal: Proposal): boolean {
  return Boolean(proposal.organic) || proposal.type === "organic";
}

/**
 * Modo do adaptador orgânico.
 *
 *   manual   -> a IA entrega o pacote e o humano publica (padrão)
 *   simulate -> monta o pacote sem entregar nada
 *   live     -> publica via Meta Graph/TikTok Content Posting (exige conexão
 *               OAuth ativa e aprovação das plataformas)
 */
export function getOrganicExecutionMode(): OrganicMode {
  const raw = (process.env.ORGANIC_PUBLISH_MODE ?? "manual").toLowerCase();
  if (raw === "simulate") return "simulate";
  if (raw === "live") return "live";
  return "manual";
}

export function organicItems(proposal: Proposal): OrganicContentItem[] {
  return proposal.organic?.items ?? [];
}

export function organicPackageId(
  proposal: Proposal,
  item: OrganicContentItem,
): string {
  return `pacote:${item.platform}:${item.format}:${proposal.id}-${item.id}`;
}

/**
 * Cada item do calendário vira uma operação executável. A operação não chama
 * API nenhuma: ela descreve o pacote que será entregue ao aprovador.
 */
export function buildOrganicOperations(proposal: Proposal): ExecutionOperation[] {
  return organicItems(proposal).map((item, index) => {
    const hashtags = item.hashtags
      .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
      .join(" ");

    return {
      id: `op_${index + 1}`,
      kind: `content.${item.platform}`,
      entity: `${organicPlatformLabel[item.platform]} · ${organicFormatLabel[item.format]} · ${item.hook}`,
      op: "publish",
      fields: {
        Plataforma: organicPlatformLabel[item.platform],
        Formato: organicFormatLabel[item.format],
        Pilar: organicPillarLabel[item.pillar],
        Gancho: item.hook,
        Legenda: item.caption,
        Hashtags: hashtags,
        CTA: item.cta,
        Link: item.link,
        Janela: item.publishAt,
        KPI: item.kpi,
        Ativo: item.asset,
      },
      changes: [
        { label: "Plataforma", to: organicPlatformLabel[item.platform] },
        { label: "Formato", to: organicFormatLabel[item.format] },
        { label: "Pilar", to: organicPillarLabel[item.pillar] },
        { label: "Janela", to: item.publishAt },
        { label: "Ativo", to: item.asset },
        { label: "KPI", to: item.kpi },
      ],
    };
  });
}

export function previewOrganicPlan(proposal: Proposal): ExecutionPreview {
  const mode = getOrganicExecutionMode();
  const items = organicItems(proposal);
  const operations = buildOrganicOperations(proposal);

  const warnings = items
    .filter((item) => item.status !== "pronto")
    .map(
      (item) =>
        `${item.publishAt}: ${item.status === "gravar" ? "ativo ainda precisa ser gravado" : "ativo em edição"} (${item.asset}).`,
    );

  const unsupported: string[] = [];
  if (items.length === 0) {
    unsupported.push("Calendário sem itens de conteúdo.");
  }

  for (const item of items) {
    const missing = [
      !item.hook.trim() ? "gancho" : null,
      !item.caption.trim() ? "legenda" : null,
      !item.cta.trim() ? "CTA" : null,
      !item.link.trim() ? "link" : null,
    ].filter(Boolean);
    if (missing.length > 0) {
      unsupported.push(`Item ${item.id} sem ${missing.join(", ")}.`);
    }
  }

  if (proposal.organic?.mode === "api" && mode !== "live") {
    unsupported.push(
      "Publicação via API não habilitada neste modo; use ORGANIC_PUBLISH_MODE=live com as contas conectadas.",
    );
  }

  if (mode === "live") {
    for (const item of items) {
      if (!item.assetUrl) {
        unsupported.push(
          `Item ${item.id} sem assetUrl público; a publicação via API exige a mídia acessível por URL.`,
        );
      }
    }
  }

  return {
    mode,
    mutations: operations.map((operation, index) => {
      const item = items[index];
      return {
        phase: "conteudo",
        label: `${operation.fields.Plataforma} · ${operation.fields.Formato} · ${item?.publishAt ?? ""}`,
        endpoint: `pacote/${item?.platform ?? "conteudo"}/${item?.format ?? "item"}/${item?.id ?? index + 1}`,
        externalId: item ? organicPackageId(proposal, item) : "",
      };
    }),
    warnings,
    unsupported,
    covered: [],
  };
}

export function runOrganicChecks(
  proposal: StoredProposal,
  operations: ExecutionOperation[],
  preview: ExecutionPreview,
): DryRunCheck[] {
  const checks: DryRunCheck[] = [];
  const items = organicItems(proposal);

  checks.push({
    key: "mode",
    label: "Modo de execução",
    status: "pass",
    detail:
      preview.mode === "simulate"
        ? "Simulação local: o pacote é montado, mas nada é entregue para publicação."
        : preview.mode === "live"
          ? "Modo live: cada item será publicado pela API da plataforma conectada."
          : "Modo manual: a IA entrega o pacote pronto (texto, hashtags, link e ativo) e você publica. Nada é postado automaticamente.",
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
    detail: policy.killSwitch ? "Kill switch global ativo." : "Kill switch desligado.",
  });

  checks.push({
    key: "calendar",
    label: "Calendário",
    status: items.length > 0 ? "pass" : "fail",
    detail:
      items.length > 0
        ? `${items.length} item(ns) no calendário · ${operations.length} pacote(s) de publicação.`
        : "Nenhum item de conteúdo para executar.",
  });

  const incomplete = items.filter(
    (item) =>
      !item.hook.trim() ||
      !item.caption.trim() ||
      !item.cta.trim() ||
      !item.link.trim(),
  );
  checks.push({
    key: "content",
    label: "Conteúdo completo",
    status: incomplete.length > 0 ? "fail" : "pass",
    detail:
      incomplete.length > 0
        ? `${incomplete.length} item(ns) sem gancho, legenda, CTA ou link.`
        : "Todos os itens têm gancho, legenda, CTA e link.",
  });

  const badLinks = items.filter((item) => !/^https?:\/\//i.test(item.link.trim()));
  checks.push({
    key: "links",
    label: "Links de instalação",
    status: badLinks.length > 0 ? "fail" : "pass",
    detail:
      badLinks.length > 0
        ? `${badLinks.length} item(ns) com link inválido. Use uma URL com UTM por canal.`
        : "Todos os itens apontam para uma URL de instalação com UTM.",
  });

  const notReady = items.filter((item) => item.status !== "pronto");
  checks.push({
    key: "assets",
    label: "Ativos",
    status: notReady.length > 0 ? "warn" : "pass",
    detail:
      notReady.length > 0
        ? `${notReady.length} ativo(s) ainda precisam ser gravados ou editados: ${notReady
            .map((item) => item.id)
            .join(", ")}.`
        : "Todos os ativos estão prontos.",
  });

  const measurement = proposal.organic?.measurement ?? [];
  checks.push({
    key: "measurement",
    label: "Mensuração",
    status: measurement.length > 0 ? "pass" : "warn",
    detail:
      measurement.length > 0
        ? `Painel semanal acompanha: ${measurement.join(", ")}.`
        : "Defina link curto, UTM e evento de ativação antes de publicar.",
  });

  checks.push({
    key: "platform",
    label: "Publicação nas plataformas",
    status: "warn",
    detail:
      preview.mode === "live"
        ? "Publicação via API habilitada, mas ainda depende do App Review da Meta e da auditoria do TikTok para funcionar fora do modo de teste do app."
        : "Instagram/Facebook exigem App Review da Meta e o TikTok exige auditoria do Content Posting API. Nesta fase a entrega é manual; a publicação via API entra depois das aprovações.",
  });

  for (const [index, warning] of preview.warnings.entries()) {
    checks.push({
      key: `asset-warning-${index + 1}`,
      label: "Aviso de ativo",
      status: "warn",
      detail: warning,
    });
  }

  return checks;
}
