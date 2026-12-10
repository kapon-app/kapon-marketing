import { Suspense } from "react";
import { io } from "next/cache";
import { ChannelBadge } from "@/components/badges";
import { brl, num } from "@/lib/format";
import {
  campaignModeLabel,
  readCampaignOverview,
  type CampaignSnapshot,
} from "@/lib/server/google-ads-read";

const statusConfig: Record<
  string,
  { label: string; dot: string; pill: string }
> = {
  ENABLED: {
    label: "Ativa",
    dot: "bg-emerald-500",
    pill: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  PAUSED: {
    label: "Pausada",
    dot: "bg-amber-500",
    pill: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  REMOVED: {
    label: "Removida",
    dot: "bg-zinc-400",
    pill: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  },
};

function statusOf(campaign: CampaignSnapshot) {
  return (
    statusConfig[campaign.status] ?? {
      label: campaign.status,
      dot: "bg-zinc-400",
      pill: "bg-zinc-100 text-zinc-600 ring-zinc-200",
    }
  );
}

export default function CampaignsPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          Campanhas
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          O que está no ar em Prado/BA. A fase 1 combina conteúdo orgânico com Google Ads.
        </p>
      </div>

      <Suspense fallback={<CampaignsSkeleton />}>
        <CampaignsContent />
      </Suspense>
    </div>
  );
}

async function CampaignsContent() {
  await io();

  const overview = await readCampaignOverview();
  const campaigns = overview.campaigns;
  const active = campaigns.filter((campaign) => campaign.status === "ENABLED");
  const budget = active.reduce((total, campaign) => total + campaign.budgetBrl, 0);
  const spend = campaigns.reduce((total, campaign) => total + campaign.costBrl, 0);
  const conversions = campaigns.reduce(
    (total, campaign) => total + campaign.conversions,
    0,
  );

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-right shadow-sm sm:float-right sm:ml-3 sm:w-auto">
        <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">
          Conta Google Ads
        </p>
        <p className="mt-0.5 text-xs font-medium text-zinc-700">
          {overview.customerName || "—"} · {overview.customerId} ·{" "}
          {campaignModeLabel(overview.mode)}
        </p>
        {overview.testAccount ? (
          <p className="mt-1 inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 ring-1 ring-inset ring-amber-200">
            Conta de teste
          </p>
        ) : null}
      </div>

      {overview.testAccount ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs leading-relaxed text-zinc-600">
          <span className="font-semibold text-zinc-800">
            Conta de teste do Google Ads.
          </span>{" "}
          Ela não veicula anúncios e não gera gasto. O acesso de produção foi
          negado pelo Google (ticket 2-1458000042606), então o fluxo de
          campanhas roda aqui de ponta a ponta e a conta real fica parada.
        </div>
      ) : null}

      {overview.error ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-medium">Não foi possível ler a conta agora.</p>
          <p className="mt-1 text-[13px] leading-relaxed text-amber-800">{overview.error}</p>
          <p className="mt-1 text-[11px] text-amber-700">
            Ajuste as variáveis GOOGLE_ADS_* na Vercel e recarregue esta página.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Ativas" value={String(active.length)} />
        <Kpi label="Verba diária" value={brl(budget)} />
        <Kpi label="Custo 7 dias" value={brl(spend)} />
        <Kpi label="Conversões 7d" value={num(conversions)} />
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-2.5 font-medium">Campanha</th>
                <th className="px-4 py-2.5 font-medium">Canal</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Grupos</th>
                <th className="px-4 py-2.5 text-right font-medium">Verba/dia</th>
                <th className="px-4 py-2.5 text-right font-medium">Impr. 7d</th>
                <th className="px-4 py-2.5 text-right font-medium">Cliques 7d</th>
                <th className="px-4 py-2.5 text-right font-medium">Custo 7d</th>
                <th className="px-4 py-2.5 text-right font-medium">Conv. 7d</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {campaigns.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-zinc-500">
                    {overview.error
                      ? "Sem dados para exibir enquanto a conta não responder."
                      : "Nenhuma campanha na conta. Aprove uma proposta em Conteúdo para criar a primeira."}
                  </td>
                </tr>
              ) : (
                campaigns.map((campaign) => {
                  const status = statusOf(campaign);
                  return (
                    <tr key={campaign.id} className="transition-colors hover:bg-zinc-50/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-zinc-900">{campaign.name}</p>
                        <p className="text-[11px] text-zinc-400">ID {campaign.id}</p>
                      </td>
                      <td className="px-4 py-3">
                        <ChannelBadge channel="google" />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${status.pill}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                        {campaign.adGroups}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                        {campaign.budgetBrl > 0 ? brl(campaign.budgetBrl) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                        {num(campaign.impressions)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                        {num(campaign.clicks)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                        {campaign.costBrl > 0 ? brl(campaign.costBrl) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                        {campaign.conversions > 0 ? num(campaign.conversions) : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-zinc-400">
        Leitura direta da Google Ads API ({campaignModeLabel(overview.mode)}). Campanhas
        criadas pelo copiloto nascem pausadas; ativar é decisão humana na conta.
      </p>
    </div>
  );
}

function CampaignsSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-zinc-100" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-[62px] animate-pulse rounded-xl border border-zinc-200 bg-white"
          />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-xl border border-zinc-200 bg-white" />
      <span className="sr-only">Lendo a conta Google Ads…</span>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3 py-3 shadow-sm">
      <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-zinc-900">{value}</p>
    </div>
  );
}
