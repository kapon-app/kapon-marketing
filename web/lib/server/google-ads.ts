import type { KeywordPlanRow, Proposal } from "@/lib/types";
import type { ExecutionMode, ExecutionOperation } from "./types";

export type GoogleAdsMode = Extract<ExecutionMode, "simulate" | "validate" | "live">;

const DEFAULT_CUSTOMER_ID = "4821173096";
const DEFAULT_API_VERSION = "v26";
const DEFAULT_LANGUAGE_ID = "1014"; // Português
const MAX_RSA_HEADLINES = 15;
const MAX_RSA_DESCRIPTIONS = 4;
const MAX_HEADLINE_LENGTH = 30;
const MAX_DESCRIPTION_LENGTH = 90;

/**
 * IDs fictícios usados apenas para montar os resource names no protótipo.
 * Em produção, estes IDs vêm da sincronização com a Google Ads API e são
 * persistidos no banco (campaign_budget_external_id, criterion_external_id).
 */
const CAMPAIGN_BUDGET_IDS: Record<string, string> = {
  "Prado · Search · Turismo": "701",
  "Prado · Search · Transfer": "702",
  "Prado · Search · Prestadores": "703",
  "Cumuruxatiba · Search · Passeios": "704",
};

const KEYWORD_CRITERIA_IDS: Record<string, string> = {
  "turismo na bahia": "601~88214",
};

export interface GoogleAdsConfig {
  mode: GoogleAdsMode;
  customerId: string;
  apiVersion: string;
  /**
   * Legado. Developer tokens foram descontinuados em 09/09/2026 e o acesso
   * agora é definido pelo projeto do Google Cloud que possui o OAuth client.
   * Se presente, continua sendo enviado (a API ignora).
   */
  developerToken?: string;
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  loginCustomerId?: string;
  /** IDs de geoTargetConstants da campanha (obrigatório para criar campanha). */
  locationIds: string[];
  /** languageConstants ID. Padrão: 1014 (Português). */
  languageId?: string;
  missing: string[];
}

export interface RemoteMutation {
  endpoint: string;
  label: string;
  body: Record<string, unknown>;
  externalId: string;
  /** Grupo de dependência: mutations são executadas na ordem em que aparecem. */
  phase: "budget" | "campaign" | "targeting" | "ad_group" | "criterion" | "ad" | "update";
  /**
   * Operações de um MutateOperation em lote (`googleAds:mutate`).
   * Necessário quando há IDs temporários (negativos): eles só resolvem
   * dentro de uma única chamada, não entre requests separados.
   */
  batch?: Array<Record<string, unknown>>;
}

export interface RemotePlan {
  mutations: RemoteMutation[];
  warnings: string[];
  unsupported: string[];
  /** Operações de criação já cobertas pela criação da campanha. */
  covered: string[];
}

export function getExecutionMode(): GoogleAdsMode {
  const raw = (process.env.GOOGLE_ADS_MODE ?? "simulate").toLowerCase();
  if (raw === "validate" || raw === "live") return raw;
  return "simulate";
}

export function getGoogleAdsConfig(): GoogleAdsConfig {
  const mode = getExecutionMode();
  const customerId = digits(process.env.GOOGLE_ADS_CUSTOMER_ID ?? DEFAULT_CUSTOMER_ID);
  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim();
  const clientId = process.env.GOOGLE_ADS_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_ADS_CLIENT_SECRET?.trim();
  const refreshToken = process.env.GOOGLE_ADS_REFRESH_TOKEN?.trim();
  const loginCustomerId = process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID
    ? digits(process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID)
    : undefined;
  const locationIds = (process.env.GOOGLE_ADS_LOCATION_IDS ?? "")
    .split(",")
    .map((value) => digits(value))
    .filter(Boolean);
  const languageId = digits(
    process.env.GOOGLE_ADS_LANGUAGE_ID ?? DEFAULT_LANGUAGE_ID,
  );

  const required: Array<[string, string | undefined]> = [
    ["GOOGLE_ADS_CLIENT_ID", clientId],
    ["GOOGLE_ADS_CLIENT_SECRET", clientSecret],
    ["GOOGLE_ADS_REFRESH_TOKEN", refreshToken],
    ["GOOGLE_ADS_CUSTOMER_ID", customerId],
    // O valor do token é ignorado desde 09/09/2026, mas a API v26 ainda
    // exige o header presente (qualquer string de 22 caracteres serve).
    ["GOOGLE_ADS_DEVELOPER_TOKEN", developerToken],
  ];

  return {
    mode,
    customerId,
    apiVersion: sanitizeVersion(process.env.GOOGLE_ADS_API_VERSION),
    developerToken,
    clientId,
    clientSecret,
    refreshToken,
    loginCustomerId,
    locationIds,
    languageId: languageId || undefined,
    missing: mode === "simulate" ? [] : required.filter(([, value]) => !value).map(([key]) => key),
  };
}

/**
 * Converte a proposta em mutações REST ordenadas da Google Ads API.
 *
 * Criação de campanha usa o plano Google da proposta (`proposal.google`) como
 * fonte da verdade — o diff é a representação para o aprovador, não o payload.
 * A ordem é: orçamento → campanha → segmentação → grupos → critérios → anúncios.
 *
 * Limitações desta versão:
 * - atualização de campanha só mapeia verba (CPC máximo vira aviso);
 * - atualização de palavra-chave só mapeia status;
 * - anúncio em campanha existente exige `GOOGLE_ADS_AD_GROUP_ID` sincronizado.
 */
export function buildRemotePlan(
  proposal: Proposal,
  operations: ExecutionOperation[],
  config: GoogleAdsConfig,
): RemotePlan {
  const mutations: RemoteMutation[] = [];
  const warnings: string[] = [];
  const unsupported: string[] = [];
  const covered: string[] = [];

  const campaignCreate = operations.find((operation) => operation.kind === "campaign.create");
  const hasCampaignCreate = Boolean(campaignCreate);

  if (campaignCreate) {
    let planned = false;
    if (!proposal.google) {
      unsupported.push(
        `Campanha "${campaignCreate.entity}" sem plano Google detalhado; não é possível montar os grupos, palavras-chave e anúncios.`,
      );
    } else {
      planned = planCampaignCreation(
        proposal,
        proposal.google,
        config,
        mutations,
        warnings,
        unsupported,
      );
    }

    if (planned) {
      for (const operation of operations) {
        if (operation === campaignCreate) continue;
        if (
          operation.kind === "ad_group.create" ||
          operation.kind === "ad.create" ||
          operation.kind === "keyword.create"
        ) {
          covered.push(operation.entity);
        }
      }
    }
  }

  for (const operation of operations) {
    if (operation === campaignCreate) continue;
    if (hasCampaignCreate && covered.includes(operation.entity)) {
      continue;
    }

    if (operation.kind === "campaign.update") {
      planCampaignUpdate(operation, config, mutations, warnings, unsupported);
      continue;
    }

    if (operation.kind === "keyword.update") {
      planKeywordUpdate(operation, config, mutations, warnings, unsupported);
      continue;
    }

    if (operation.kind === "ad.create") {
      planExistingCampaignAd(proposal, operation, config, mutations, warnings, unsupported);
      continue;
    }

    if (operation.kind === "ad_group.create" || operation.kind === "keyword.create") {
      unsupported.push(
        `Operação "${operation.kind}" (${operation.entity}) só é suportada junto da criação de uma campanha nova.`,
      );
      continue;
    }

    unsupported.push(
      `Operação "${operation.kind}" (${operation.entity}) ainda não tem mapeamento live. Use o modo simulação ou execute manualmente.`,
    );
  }

  return { mutations, warnings, unsupported, covered };
}

export async function runRemoteMutations(
  config: GoogleAdsConfig,
  mutations: RemoteMutation[],
  validateOnly: boolean,
): Promise<Array<{ label: string; externalId: string; response: unknown }>> {
  const resultsById = new Map<RemoteMutation, { label: string; externalId: string; response: unknown }>();

  // O Google Ads recusa duas campanhas ativas/pausadas com o mesmo nome.
  // Renomeia a criação (sufixo numérico) antes de enviar, sem tocar nos IDs
  // temporários que amarram o resto do lote.
  await ensureUniqueCampaignNames(config, mutations);

  // IDs temporários só existem dentro de um mesmo request: a criação da
  // campanha inteira vai em um único `googleAds:mutate`.
  const batched = mutations.filter((mutation) => (mutation.batch?.length ?? 0) > 0);
  if (batched.length > 0) {
    const mutateOperations = batched.flatMap((mutation) => mutation.batch ?? []);
    const response = await googleAdsRequest(
      config,
      `customers/${config.customerId}/googleAds:mutate`,
      { mutateOperations },
      validateOnly,
    );

    // A resposta segue a ordem das operações enviadas. Guardar o resourceName
    // real (em vez do ID temporário negativo) é o que permite pausar, editar
    // ou remover a campanha depois.
    const resourceNames = extractResourceNames(response);
    let cursor = 0;
    for (const mutation of batched) {
      const count = mutation.batch?.length ?? 0;
      const firstName = resourceNames[cursor];
      cursor += count;
      resultsById.set(mutation, {
        label: mutation.label,
        externalId: firstName ?? mutation.externalId,
        response,
      });
    }
  }

  for (const mutation of mutations) {
    if (resultsById.has(mutation)) continue;
    const response = await googleAdsRequest(
      config,
      mutation.endpoint,
      { ...mutation.body, validateOnly },
      validateOnly,
    );
    resultsById.set(mutation, {
      label: mutation.label,
      externalId: extractResourceNames(response)[0] ?? mutation.externalId,
      response,
    });
  }

  return mutations.map((mutation) => resultsById.get(mutation)!);
}

function extractResourceNames(response: unknown): string[] {
  if (!response || typeof response !== "object") return [];
  const record = response as {
    results?: unknown;
    mutateOperationResponses?: unknown;
  };

  const fromResult = (result: unknown): string | undefined => {
    if (!result || typeof result !== "object") return undefined;
    const name = (result as { resourceName?: unknown }).resourceName;
    return typeof name === "string" ? name : undefined;
  };

  // Mutate de serviço específico (campaigns:mutate, campaignBudgets:mutate…).
  if (Array.isArray(record.results) && record.results.length > 0) {
    return record.results.map(fromResult).filter((name): name is string => Boolean(name));
  }

  // googleAds:mutate devolve mutateOperationResponses com um campo por tipo
  // de operação (campaignResult, adGroupResult, campaignCriterionResult…).
  if (Array.isArray(record.mutateOperationResponses)) {
    return record.mutateOperationResponses
      .map((operationResponse) => {
        if (!operationResponse || typeof operationResponse !== "object") return undefined;
        for (const value of Object.values(operationResponse)) {
          const name = fromResult(value);
          if (name) return name;
        }
        return undefined;
      })
      .filter((name): name is string => Boolean(name));
  }

  return [];
}

/**
 * Renomeia a campanha criada quando já existe outra ativa/pausada com o mesmo
 * nome. O Google Ads rejeita nomes duplicados com DUPLICATE_CAMPAIGN_NAME.
 */
async function ensureUniqueCampaignNames(
  config: GoogleAdsConfig,
  mutations: RemoteMutation[],
): Promise<void> {
  const creates = mutations
    .flatMap((mutation) => mutation.batch ?? [])
    .map(
      (operation) =>
        (operation as { campaignOperation?: { create?: { name?: string } } })
          .campaignOperation?.create,
    )
    .filter((create): create is { name?: string } => Boolean(create));

  for (const create of creates) {
    // Normaliza sufixos deixados por tentativas anteriores ("· 2", "· 3 · 2")
    // para não acumular numeração a cada retry.
    const raw = String(create.name ?? "").trim();
    if (!raw) continue;
    const base = raw.replace(/(?:\s*·\s*\d+)+$/u, "").trim() || raw;

    let candidate = base;
    for (let suffix = 2; suffix <= 99; suffix += 1) {
      if (!(await campaignNameInUse(config, candidate))) break;
      candidate = `${base} · ${suffix}`;
    }

    create.name = candidate;
  }
}

async function campaignNameInUse(
  config: GoogleAdsConfig,
  name: string,
): Promise<boolean> {
  const escaped = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  try {
    const response = (await googleAdsSearch(config, {
      query: `SELECT campaign.id FROM campaign WHERE campaign.name = '${escaped}' AND campaign.status IN ('ENABLED','PAUSED') LIMIT 1`,
    })) as { results?: unknown[] };
    return (response.results?.length ?? 0) > 0;
  } catch {
    // Se a consulta falhar, segue com o nome original: o erro do mutate
    // continua sendo a fonte da verdade.
    return false;
  }
}

/**
 * Consulta somente leitura na conta configurada (GOOGLE_ADS_*).
 * Usada pela página de campanhas e por diagnósticos.
 */
export async function queryGoogleAds<T = Record<string, unknown>>(
  query: string,
): Promise<T[]> {
  const config = getGoogleAdsConfig();
  if (config.missing.length > 0) {
    throw new Error(`Credenciais ausentes: ${config.missing.join(", ")}`);
  }
  const response = (await googleAdsSearch(config, { query })) as {
    results?: T[];
  };
  return response.results ?? [];
}

async function googleAdsSearch(
  config: GoogleAdsConfig,
  body: Record<string, unknown>,
): Promise<unknown> {
  if (config.missing.length > 0) {
    throw new Error(`Credenciais ausentes: ${config.missing.join(", ")}`);
  }

  const token = await getAccessToken(config);
  const response = await fetch(
    `https://googleads.googleapis.com/${config.apiVersion}/customers/${config.customerId}/googleAds:search`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(config.developerToken ? { "developer-token": config.developerToken } : {}),
        ...(config.loginCustomerId
          ? { "login-customer-id": config.loginCustomerId }
          : {}),
      },
      body: JSON.stringify(body),
      cache: "no-store",
    },
  );

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!response.ok) {
    const message = extractErrorMessage(parsed) ?? text.slice(0, 240);
    throw new Error(`Google Ads API ${response.status} (search): ${message}`);
  }

  return parsed;
}

/** Operações abstratas derivadas do diff (mesma regra usada em execution.ts). */function planCampaignCreation(
  proposal: Proposal,
  plan: NonNullable<Proposal["google"]>,
  config: GoogleAdsConfig,
  mutations: RemoteMutation[],
  warnings: string[],
  unsupported: string[],
): boolean {
  const campaignName =
    proposal.diff.find((group) => group.entity === "campanha")?.name ??
    `Kapon · ${plan.campaignType}`;
  const budgetBrl = plan.dailyBudgetBrl ?? proposal.dailySpendBrl;

  if (!budgetBrl || budgetBrl <= 0) {
    unsupported.push(`Campanha "${campaignName}" sem verba diária definida.`);
    return false;
  }

  let locationIds = config.locationIds;
  if (locationIds.length === 0) {
    if (config.mode === "simulate") {
      locationIds = ["2076"]; // Brasil — apenas prévia de simulação
      warnings.push(
        `GOOGLE_ADS_LOCATION_IDS não configurado; a prévia usa Brasil (2076) como geo de demonstração. Defina os IDs reais de "${plan.locations}" para validate/live.`,
      );
    } else {
      unsupported.push(
        `Criação de campanha exige geo target IDs. Configure GOOGLE_ADS_LOCATION_IDS (ex.: "1000000,1000001") ou sincronize o geo de "${plan.locations}".`,
      );
      return false;
    }
  }

  const budgetResource = `customers/${config.customerId}/campaignBudgets/-1`;
  const campaignResource = `customers/${config.customerId}/campaigns/-2`;
  const cpcCeiling = parseBrl(plan.bidStrategy.match(/R\$\s*([\d.,]+)/)?.[1]);
  const cpcMicros = cpcCeiling ? String(Math.round(cpcCeiling * 1_000_000)) : undefined;

  const budgetCreate = {
    resourceName: budgetResource,
    name: `Kapon · ${campaignName}`,
    amountMicros: String(Math.round(budgetBrl * 1_000_000)),
    explicitlyShared: false,
  };

  mutations.push({
    phase: "budget",
    endpoint: `customers/${config.customerId}/campaignBudgets:mutate`,
    label: `Criar verba · ${campaignName}`,
    externalId: budgetResource,
    batch: [{ campaignBudgetOperation: { create: budgetCreate } }],
    body: {
      operations: [{ create: budgetCreate }],
    },
  });

  const campaignCreate = {
    resourceName: campaignResource,
    name: campaignName,
    status: "PAUSED",
    advertisingChannelType: "SEARCH",
    campaignBudget: budgetResource,
    containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
    networkSettings: {
      targetGoogleSearch: true,
      targetSearchNetwork: false,
      targetContentNetwork: false,
      targetPartnerSearchNetwork: false,
    },
    geoTargetTypeSetting: {
      positiveGeoTargetType: "PRESENCE",
    },
    // "Maximizar cliques" quando há teto de CPC; caso contrário, CPC manual.
    ...(cpcMicros
      ? { targetSpend: { cpcBidCeilingMicros: cpcMicros } }
      : { manualCpc: {} }),
  };

  mutations.push({
    phase: "campaign",
    endpoint: `customers/${config.customerId}/campaigns:mutate`,
    label: `Criar campanha · ${campaignName}`,
    externalId: campaignResource,
    batch: [{ campaignOperation: { create: campaignCreate } }],
    body: {
      operations: [{ create: campaignCreate }],
    },
  });

  mutations.push({
    phase: "targeting",
    endpoint: `customers/${config.customerId}/campaignCriteria:mutate`,
    label: `Geo · ${locationIds.length} localidade(s)`,
    externalId: `customers/${config.customerId}/campaignCriteria/-3`,
    batch: locationIds.map((locationId) => ({
      campaignCriterionOperation: {
        create: {
          campaign: campaignResource,
          location: { geoTargetConstant: `geoTargetConstants/${locationId}` },
        },
      },
    })),
    body: {
      operations: locationIds.map((locationId) => ({
        create: {
          campaign: campaignResource,
          location: { geoTargetConstant: `geoTargetConstants/${locationId}` },
        },
      })),
    },
  });

  if (config.languageId) {
    mutations.push({
      phase: "targeting",
      endpoint: `customers/${config.customerId}/campaignCriteria:mutate`,
      label: `Idioma · ${config.languageId}`,
      externalId: `customers/${config.customerId}/campaignCriteria/-4`,
      batch: [
        {
          campaignCriterionOperation: {
            create: {
              campaign: campaignResource,
              language: { languageConstant: `languageConstants/${config.languageId}` },
            },
          },
        },
      ],
      body: {
        operations: [
          {
            create: {
              campaign: campaignResource,
              language: { languageConstant: `languageConstants/${config.languageId}` },
            },
          },
        ],
      },
    });
  } else {
    warnings.push("Sem GOOGLE_ADS_LANGUAGE_ID; a campanha ficará sem critério de idioma.");
  }

  const groups = groupKeywords(plan.keywords);
  if (groups.length === 0) {
    unsupported.push(`Campanha "${campaignName}" sem palavras-chave no plano Google.`);
    return false;
  }

  const groupIds = new Map<string, number>();
  groups.forEach((group, index) => {
    groupIds.set(group.name, index + 10);
  });

  const adGroupCreates = groups.map((group) => {
    const id = groupIds.get(group.name)!;
    const maxCpc = Math.max(...group.keywords.map((keyword) => keyword.cpcHigh), 0);
    const bidMicros =
      maxCpc > 0 ? String(Math.round(maxCpc * 1_000_000)) : cpcMicros;
    return {
      resourceName: `customers/${config.customerId}/adGroups/-${id}`,
      name: group.name,
      campaign: campaignResource,
      status: "PAUSED",
      type: "SEARCH_STANDARD",
      ...(bidMicros ? { cpcBidMicros: bidMicros } : {}),
    };
  });

  mutations.push({
    phase: "ad_group",
    endpoint: `customers/${config.customerId}/adGroups:mutate`,
    label: `Criar ${groups.length} grupo(s) de anúncios`,
    externalId: `customers/${config.customerId}/adGroups/-10`,
    batch: adGroupCreates.map((create) => ({ adGroupOperation: { create } })),
    body: {
      operations: adGroupCreates.map((create) => ({ create })),
    },
  });

  for (const group of groups) {
    const id = groupIds.get(group.name)!;
    mutations.push({
      phase: "criterion",
      endpoint: `customers/${config.customerId}/adGroupCriteria:mutate`,
      label: `Palavras-chave · ${group.name} (${group.keywords.length})`,
      externalId: `customers/${config.customerId}/adGroupCriteria/-${id}`,
      batch: group.keywords.map((keyword) => ({
        adGroupCriterionOperation: {
          create: {
            adGroup: `customers/${config.customerId}/adGroups/-${id}`,
            status: "ENABLED",
            keyword: {
              text: keyword.term,
              matchType: matchTypeToApi(keyword.matchType),
            },
            ...(keyword.cpcHigh > 0
              ? { cpcBidMicros: String(Math.round(keyword.cpcHigh * 1_000_000)) }
              : {}),
          },
        },
      })),
      body: {
        operations: group.keywords.map((keyword) => ({
          create: {
            adGroup: `customers/${config.customerId}/adGroups/-${id}`,
            status: "ENABLED",
            keyword: {
              text: keyword.term,
              matchType: matchTypeToApi(keyword.matchType),
            },
            ...(keyword.cpcHigh > 0
              ? { cpcBidMicros: String(Math.round(keyword.cpcHigh * 1_000_000)) }
              : {}),
          },
        })),
      },
    });
  }

  if (plan.negatives.length > 0) {
    mutations.push({
      phase: "criterion",
      endpoint: `customers/${config.customerId}/campaignCriteria:mutate`,
      label: `Negativas · ${plan.negatives.length}`,
      externalId: `customers/${config.customerId}/campaignCriteria/-5`,
      batch: plan.negatives.map((term) => ({
        campaignCriterionOperation: {
          create: {
            campaign: campaignResource,
            negative: true,
            keyword: { text: term, matchType: "BROAD" },
          },
        },
      })),
      body: {
        operations: plan.negatives.map((term) => ({
          create: {
            campaign: campaignResource,
            negative: true,
            keyword: { text: term, matchType: "BROAD" },
          },
        })),
      },
    });
  }

  const finalUrl = findFinalUrl(proposal) ?? "https://www.kapon.com.br";
  const rsa = buildRsa(plan.assets, warnings);
  if (!rsa) {
    warnings.push(
      `Sem ativos RSA válidos em "${campaignName}"; os grupos serão criados sem anúncio.`,
    );
    return true;
  }

  mutations.push({
    phase: "ad",
    endpoint: `customers/${config.customerId}/adGroupAds:mutate`,
    label: `Criar RSA em ${groups.length} grupo(s)`,
    externalId: `customers/${config.customerId}/adGroupAds/-6`,
    batch: groups.map((group) => ({
      adGroupAdOperation: {
        create: {
          adGroup: `customers/${config.customerId}/adGroups/-${groupIds.get(group.name)!}`,
          status: "PAUSED",
          ad: {
            finalUrls: [finalUrl],
            responsiveSearchAd: rsa,
          },
        },
      },
    })),
    body: {
      operations: groups.map((group) => ({
        create: {
          adGroup: `customers/${config.customerId}/adGroups/-${groupIds.get(group.name)!}`,
          status: "PAUSED",
          ad: {
            finalUrls: [finalUrl],
            responsiveSearchAd: rsa,
          },
        },
      })),
    },
  });

  return true;
}

function planCampaignUpdate(
  operation: ExecutionOperation,
  config: GoogleAdsConfig,
  mutations: RemoteMutation[],
  warnings: string[],
  unsupported: string[],
): void {
  const budget = parseBrl(operation.fields["Verba diária"]);
  const budgetId = CAMPAIGN_BUDGET_IDS[operation.entity];

  if (operation.fields["CPC máximo"] !== undefined) {
    warnings.push(
      `CPC máximo de "${operation.entity}" não é enviado por esta versão; ajuste manualmente no painel ou aguarde o mapeamento de lances.`,
    );
  }

  if (budget === undefined) return;

  if (!budgetId) {
    unsupported.push(
      `Sem ID externo de orçamento para a campanha "${operation.entity}". Sincronize a conta antes de executar.`,
    );
    return;
  }

  const resourceName = `customers/${config.customerId}/campaignBudgets/${budgetId}`;
  mutations.push({
    phase: "update",
    endpoint: `customers/${config.customerId}/campaignBudgets:mutate`,
    label: `Verba diária · ${operation.entity}`,
    externalId: resourceName,
    body: {
      operations: [
        {
          update: {
            resourceName,
            amountMicros: String(Math.round(budget * 1_000_000)),
          },
          updateMask: "amountMicros",
        },
      ],
    },
  });
}

function planKeywordUpdate(
  operation: ExecutionOperation,
  config: GoogleAdsConfig,
  mutations: RemoteMutation[],
  warnings: string[],
  unsupported: string[],
): void {
  const status = String(operation.fields["Status"] ?? "").toLowerCase();
  const term = cleanKeywordName(operation.entity);
  const criterionId = KEYWORD_CRITERIA_IDS[term];

  if (!criterionId) {
    unsupported.push(
      `Sem ID externo para a palavra-chave "${term}". Sincronize os critérios da conta antes de executar.`,
    );
    return;
  }

  const nextStatus = status.includes("pausad")
    ? "PAUSED"
    : status.includes("ativ")
      ? "ENABLED"
      : null;

  if (!nextStatus) {
    warnings.push(`Status "${operation.fields["Status"]}" não mapeado para "${term}".`);
    return;
  }

  const resourceName = `customers/${config.customerId}/adGroupCriteria/${criterionId}`;
  mutations.push({
    phase: "update",
    endpoint: `customers/${config.customerId}/adGroupCriteria:mutate`,
    label: `Status · ${term}`,
    externalId: resourceName,
    body: {
      operations: [
        {
          update: { resourceName, status: nextStatus },
          updateMask: "status",
        },
      ],
    },
  });
}

function planExistingCampaignAd(
  proposal: Proposal,
  operation: ExecutionOperation,
  config: GoogleAdsConfig,
  mutations: RemoteMutation[],
  warnings: string[],
  unsupported: string[],
): void {
  const adGroupId = digits(process.env.GOOGLE_ADS_AD_GROUP_ID ?? "");
  if (!adGroupId) {
    unsupported.push(
      `Anúncio "${operation.entity}" pertence a uma campanha existente. Configure GOOGLE_ADS_AD_GROUP_ID (grupo alvo) para publicar.`,
    );
    return;
  }

  const finalUrl = findFinalUrl(proposal) ?? "https://www.kapon.com.br";
  const rsa = buildRsa(proposal.google?.assets, warnings);
  if (!rsa) {
    unsupported.push(`Anúncio "${operation.entity}" sem ativos RSA válidos.`);
    return;
  }

  mutations.push({
    phase: "ad",
    endpoint: `customers/${config.customerId}/adGroupAds:mutate`,
    label: `Criar anúncio · ${operation.entity}`,
    externalId: `customers/${config.customerId}/adGroupAds/-7`,
    body: {
      operations: [
        {
          create: {
            adGroup: `customers/${config.customerId}/adGroups/${adGroupId}`,
            status: "PAUSED",
            ad: { finalUrls: [finalUrl], responsiveSearchAd: rsa },
          },
        },
      ],
    },
  });
}

function buildRsa(
  assets: NonNullable<Proposal["google"]>["assets"],
  warnings: string[],
): { headlines: Array<{ text: string }>; descriptions: Array<{ text: string }> } | null {
  if (!assets) return null;

  const headlines = assets.headlines
    .map((text) => text.trim())
    .filter(Boolean)
    .slice(0, MAX_RSA_HEADLINES);
  const descriptions = assets.descriptions
    .map((text) => text.trim())
    .filter(Boolean)
    .slice(0, MAX_RSA_DESCRIPTIONS);

  if (headlines.length < 3 || descriptions.length < 2) return null;

  for (const headline of headlines) {
    if (headline.length > MAX_HEADLINE_LENGTH) {
      warnings.push(
        `Título "${headline}" excede ${MAX_HEADLINE_LENGTH} caracteres e será truncado pelo Google.`,
      );
    }
  }
  for (const description of descriptions) {
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      warnings.push(
        `Descrição "${description.slice(0, 40)}…" excede ${MAX_DESCRIPTION_LENGTH} caracteres e será truncada pelo Google.`,
      );
    }
  }

  return {
    headlines: headlines.map((text) => ({ text })),
    descriptions: descriptions.map((text) => ({ text })),
  };
}

function groupKeywords(keywords: KeywordPlanRow[]): Array<{
  name: string;
  keywords: KeywordPlanRow[];
}> {
  const groups = new Map<string, KeywordPlanRow[]>();
  for (const keyword of keywords) {
    const name = keyword.group?.trim() || "Geral";
    const list = groups.get(name) ?? [];
    list.push(keyword);
    groups.set(name, list);
  }
  return Array.from(groups, ([name, list]) => ({ name, keywords: list }));
}

async function googleAdsRequest(
  config: GoogleAdsConfig,
  endpoint: string,
  body: Record<string, unknown>,
  validateOnly: boolean,
): Promise<unknown> {
  if (config.missing.length > 0) {
    throw new Error(`Credenciais ausentes: ${config.missing.join(", ")}`);
  }

  const token = await getAccessToken(config);
  const response = await fetch(
    `https://googleads.googleapis.com/${config.apiVersion}/${endpoint}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(config.developerToken ? { "developer-token": config.developerToken } : {}),
        ...(config.loginCustomerId
          ? { "login-customer-id": config.loginCustomerId }
          : {}),
      },
      body: JSON.stringify(body),
      cache: "no-store",
    },
  );

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!response.ok) {
    const message = extractErrorMessage(parsed) ?? text.slice(0, 240);
    const hint = accessLevelHint(text);
    throw new Error(
      `Google Ads API ${response.status}${validateOnly ? " (validateOnly)" : ""}: ${message}${hint ? ` — ${hint}` : ""}`,
    );
  }

  return parsed;
}

/**
 * Traduz erros de nível de acesso do projeto Google Cloud (pós-sunset do
 * developer token) em uma ação concreta para quem opera a conta.
 */
function accessLevelHint(raw: string): string | undefined {
  if (
    raw.includes("CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION") ||
    raw.includes("ACTION_NOT_PERMITTED")
  ) {
    return "o projeto Google Cloud está com acesso Test e não pode operar conta de produção; aplique para Explorer em console.cloud.google.com/google/ads-apis/overview.";
  }
  if (raw.includes("AUTHORIZATION_ERROR")) {
    return "revise o nível de acesso do projeto Google Cloud e se o usuário do OAuth tem acesso à conta.";
  }
  return undefined;
}

const accessTokenCache = new Map<string, { token: string; expiresAt: number }>();

async function getAccessToken(config: GoogleAdsConfig): Promise<string> {
  const cacheKey = `${config.clientId}:${config.refreshToken}`;
  const cached = accessTokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.token;
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId!,
      client_secret: config.clientSecret!,
      refresh_token: config.refreshToken!,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!response.ok) {
    throw new Error(
      `OAuth Google falhou (${response.status}): ${extractErrorMessage(parsed) ?? "sem detalhes"}`,
    );
  }

  const token =
    parsed && typeof parsed === "object" && "access_token" in parsed
      ? (parsed as { access_token?: unknown }).access_token
      : undefined;

  if (typeof token !== "string" || !token) {
    throw new Error("OAuth Google não retornou access_token.");
  }

  const expiresIn =
    parsed && typeof parsed === "object" && "expires_in" in parsed
      ? Number((parsed as { expires_in?: unknown }).expires_in)
      : NaN;
  accessTokenCache.set(cacheKey, {
    token,
    expiresAt:
      Date.now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600) * 1000,
  });

  return token;
}

function extractErrorMessage(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as {
    error?: unknown;
    error_description?: unknown;
  };
  const error = record.error;

  // Google Ads API: { error: { code, message, status, details[] } }
  if (error && typeof error === "object" && "message" in error) {
    const record = error as {
      message?: unknown;
      details?: unknown;
    };
    const message =
      typeof record.message === "string" ? record.message : undefined;
    // Detalhes por campo ajudam a diagnosticar 400 genéricos do validateOnly.
    const extra: string[] = [];
    if (Array.isArray(record.details)) {
      for (const detail of record.details) {
        const errors = (detail as { errors?: unknown })?.errors;
        if (!Array.isArray(errors)) continue;
        for (const item of errors) {
          const entry = item as {
            message?: unknown;
            errorCode?: Record<string, unknown>;
            location?: { fieldPath?: unknown };
          };
          const code = entry.errorCode
            ? Object.values(entry.errorCode).find((v) => typeof v === "string")
            : undefined;
          const path = Array.isArray(entry.location?.fieldPath)
            ? entry.location.fieldPath.join(".")
            : Array.isArray(
                  (entry.location as { fieldPathElements?: unknown })?.fieldPathElements,
                )
              ? (
                  (entry.location as {
                    fieldPathElements: Array<{ fieldName?: unknown; index?: unknown }>;
                  }).fieldPathElements
                )
                  .map((element) =>
                    typeof element.fieldName === "string"
                      ? `${element.fieldName}${typeof element.index === "number" ? `[${element.index}]` : ""}`
                      : "",
                  )
                  .filter(Boolean)
                  .join(".")
              : undefined;
          const text = typeof entry.message === "string" ? entry.message : undefined;
          const line = [code, path, text].filter(Boolean).join(" · ");
          if (line) extra.push(line);
        }
      }
    }
    if (!message && extra.length === 0) return undefined;
    return `${message ?? "Erro da API"}${extra.length ? ` (${extra.slice(0, 3).join(" | ")})` : ""}`;
  }

  // OAuth 2.0: { error: "invalid_client", error_description: "..." }
  if (typeof error === "string" && error) {
    const description =
      typeof record.error_description === "string" ? record.error_description : undefined;
    return description ? `${error}: ${description}` : error;
  }

  return undefined;
}

function matchTypeToApi(matchType: KeywordPlanRow["matchType"]): string {
  if (matchType === "exact") return "EXACT";
  if (matchType === "phrase") return "PHRASE";
  return "BROAD";
}

function findFinalUrl(proposal: Proposal): string | undefined {
  for (const group of proposal.diff) {
    for (const field of group.fields) {
      if (!/destino|url final/i.test(field.label)) continue;
      const value = field.to ?? field.from;
      if (typeof value !== "string") continue;
      const trimmed = value.trim();
      if (!trimmed) continue;
      return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    }
  }
  return undefined;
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

function cleanKeywordName(value: string): string {
  return value
    .replace(/\s*\((?:ampla|frase|exata)\)\s*$/i, "")
    .replace(/^["']|["']$/g, "")
    .trim()
    .toLowerCase();
}

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

function sanitizeVersion(value: string | undefined): string {
  if (value && /^v\d+$/.test(value)) return value;
  return DEFAULT_API_VERSION;
}
