import { getGoogleAdsConfig, queryGoogleAds } from "./google-ads";

export interface CampaignSnapshot {
  id: string;
  name: string;
  status: string;
  channel: string;
  budgetBrl: number;
  adGroups: number;
  impressions: number;
  clicks: number;
  costBrl: number;
  conversions: number;
}

export interface CampaignOverview {
  mode: string;
  customerId: string;
  customerName: string;
  currency: string;
  /** Conta de teste do Google Ads: não veicula anúncios e não gasta. */
  testAccount: boolean;
  customerStatus: string;
  campaigns: CampaignSnapshot[];
  /** Motivo de a leitura não ter funcionado (sem credenciais, API fora etc.). */
  error?: string;
}

interface CampaignRow {
  campaign?: {
    id?: string;
    name?: string;
    status?: string;
    advertisingChannelType?: string;
  };
  campaignBudget?: { amountMicros?: string };
}

interface MetricsRow {
  campaign?: { id?: string };
  metrics?: {
    impressions?: string;
    clicks?: string;
    costMicros?: string;
    conversions?: string;
  };
}

interface AdGroupRow {
  campaign?: { id?: string };
}

interface CustomerRow {
  customer?: {
    id?: string;
    descriptiveName?: string;
    currencyCode?: string;
    testAccount?: boolean;
    status?: string;
  };
}

const num = (value: string | undefined): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Lê a estrutura real da conta Google Ads configurada. Sempre somente leitura:
 * nada aqui publica, ativa ou altera campanhas.
 */
export async function readCampaignOverview(): Promise<CampaignOverview> {
  const config = getGoogleAdsConfig();
  const base = {
    mode: config.mode,
    customerId: config.customerId,
    customerName: "",
    currency: "BRL",
    testAccount: false,
    customerStatus: "",
  };

  if (config.mode === "simulate") {
    return {
      ...base,
      campaigns: [],
      error:
        "Modo simulação. Defina GOOGLE_ADS_MODE=validate ou live para ler a conta real.",
    };
  }

  if (config.missing.length > 0) {
    return {
      ...base,
      campaigns: [],
      error: `Credenciais ausentes: ${config.missing.join(", ")}.`,
    };
  }

  try {
    const [customerRows, campaignRows, metricsRows, adGroupRows] = await Promise.all([
      queryGoogleAds<CustomerRow>(
        "SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.test_account, customer.status FROM customer LIMIT 1",
      ),
      queryGoogleAds<CampaignRow>(
        "SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type, campaign_budget.amount_micros FROM campaign WHERE campaign.status != 'REMOVED' ORDER BY campaign.name",
      ),
      queryGoogleAds<MetricsRow>(
        "SELECT campaign.id, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM campaign WHERE segments.date DURING LAST_7_DAYS AND campaign.status != 'REMOVED'",
      ),
      queryGoogleAds<AdGroupRow>(
        "SELECT campaign.id, ad_group.id FROM ad_group WHERE ad_group.status != 'REMOVED'",
      ),
    ]);

    const metricsByCampaign = new Map<
      string,
      { impressions: number; clicks: number; costBrl: number; conversions: number }
    >();
    for (const row of metricsRows) {
      const id = row.campaign?.id;
      if (!id) continue;
      const current = metricsByCampaign.get(id) ?? {
        impressions: 0,
        clicks: 0,
        costBrl: 0,
        conversions: 0,
      };
      current.impressions += num(row.metrics?.impressions);
      current.clicks += num(row.metrics?.clicks);
      current.costBrl += num(row.metrics?.costMicros) / 1_000_000;
      current.conversions += num(row.metrics?.conversions);
      metricsByCampaign.set(id, current);
    }

    const adGroupsByCampaign = new Map<string, number>();
    for (const row of adGroupRows) {
      const id = row.campaign?.id;
      if (!id) continue;
      adGroupsByCampaign.set(id, (adGroupsByCampaign.get(id) ?? 0) + 1);
    }

    const campaigns = campaignRows.map((row): CampaignSnapshot => {
      const campaign = row.campaign ?? {};
      const metrics = metricsByCampaign.get(campaign.id ?? "") ?? {
        impressions: 0,
        clicks: 0,
        costBrl: 0,
        conversions: 0,
      };
      return {
        id: campaign.id ?? "",
        name: campaign.name ?? "(sem nome)",
        status: campaign.status ?? "UNKNOWN",
        channel: campaign.advertisingChannelType ?? "SEARCH",
        budgetBrl: num(row.campaignBudget?.amountMicros) / 1_000_000,
        adGroups: adGroupsByCampaign.get(campaign.id ?? "") ?? 0,
        ...metrics,
      };
    });

    const customer = customerRows[0]?.customer;
    return {
      ...base,
      customerName: customer?.descriptiveName ?? "",
      currency: customer?.currencyCode ?? "BRL",
      testAccount: customer?.testAccount === true,
      customerStatus: customer?.status ?? "",
      campaigns,
    };
  } catch (error) {
    return {
      ...base,
      campaigns: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function campaignModeLabel(mode: string): string {
  if (mode === "live") return "Live";
  if (mode === "validate") return "Dry-run";
  return "Simulação";
}
