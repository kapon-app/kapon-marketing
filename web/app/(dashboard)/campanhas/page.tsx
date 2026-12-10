import { ChannelBadge } from "@/components/badges";
import { brl } from "@/lib/format";
import { campaigns } from "@/lib/mock-data";

const statusConfig = {
  ativa: { label: "Ativa", dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  pausada: { label: "Pausada", dot: "bg-amber-500", pill: "bg-amber-50 text-amber-800 ring-amber-200" },
  encerrada: { label: "Encerrada", dot: "bg-zinc-400", pill: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
} as const;

export default function CampaignsPage() {
  const active = campaigns.filter((c) => c.status === "ativa");
  const spend = campaigns.reduce((total, c) => total + c.spend7dBrl, 0);
  const budget = active.reduce((total, c) => total + c.dailyBudgetBrl, 0);
  const activeChannels = new Set(active.map((c) => c.channel)).size;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">Campanhas</h1>
        <p className="mt-1 text-sm text-zinc-500">
          O que está no ar em Prado/BA. A fase 1 combina conteúdo orgânico com Google Ads.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Ativas" value={String(active.length)} />
        <Kpi label="Verba diária" value={brl(budget)} />
        <Kpi label="Gasto 7 dias" value={brl(spend)} />
        <Kpi label="Canais ativos" value={String(activeChannels)} />
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-2.5 font-medium">Campanha</th>
                <th className="px-4 py-2.5 font-medium">Canal</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Verba/dia</th>
                <th className="px-4 py-2.5 text-right font-medium">Gasto 7d</th>
                <th className="px-4 py-2.5 text-right font-medium">CPA</th>
                <th className="px-4 py-2.5 text-right font-medium">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {campaigns.map((campaign) => {
                const status = statusConfig[campaign.status];
                return (
                  <tr key={campaign.id} className="transition-colors hover:bg-zinc-50/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-zinc-900">{campaign.name}</p>
                      <p className="text-[11px] text-zinc-400">
                        {campaign.note ?? campaign.id}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <ChannelBadge channel={campaign.channel} />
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
                      {campaign.dailyBudgetBrl > 0 ? brl(campaign.dailyBudgetBrl) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                      {campaign.spend7dBrl > 0 ? brl(campaign.spend7dBrl) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                      {campaign.cpaBrl > 0 ? brl(campaign.cpaBrl) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <span className={campaign.roas >= 2 ? "font-medium text-emerald-700" : "text-zinc-700"}>
                        {campaign.roas > 0 ? `${campaign.roas.toFixed(1)}×` : "—"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-zinc-400">
        Dados mockados. A ingestão real virá da Google Ads API; a publicação orgânica em
        Meta/TikTok entra em modo manual nesta fase.
      </p>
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
