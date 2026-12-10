import Link from "next/link";
import {
  ArrowUpRight,
  Ban,
  CircleDollarSign,
  Eye,
  MousePointerClick,
  Percent,
  Target,
  Wallet,
} from "lucide-react";
import { GoogleAdsView } from "@/components/google-ads-view";
import { brl, num } from "@/lib/format";
import {
  briefing,
  campaigns,
  googleAccount,
  googleKeywords,
  searchTerms,
} from "@/lib/mock-data";

export default function GoogleAdsPage() {
  const googleCampaigns = campaigns.filter((c) => c.channel === "google");
  const account = googleAccount;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
              Google Ads
            </h1>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 ring-1 ring-inset ring-indigo-200">
              {briefing.phase}
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Conta de {briefing.city}/{briefing.state} para turismo. Somente Google Search
            nesta fase, com foco em passeios, transfers e serviços locais.
          </p>
        </div>

        <Link
          href="/proposals/P-1042"
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-700"
        >
          Revisar proposta de lançamento
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-[11px] text-zinc-500 shadow-sm">
        <span className="font-medium text-zinc-800">{account.name}</span>
        <span className="font-mono text-zinc-400">{account.customerId}</span>
        <span>{account.currency}</span>
        <span>{account.timezone}</span>
        <span className="inline-flex items-center gap-1 text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {account.status}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          icon={Wallet}
          label="Gasto 7 dias"
          value={brl(account.spend7d)}
          hint="dentro do teto mensal"
        />
        <Kpi
          icon={MousePointerClick}
          label="Cliques"
          value={num(account.clicks7d)}
          hint={`${num(account.impressions7d)} impressões`}
        />
        <Kpi
          icon={Percent}
          label="CTR"
          value={`${(account.ctr * 100).toFixed(1)}%`}
          hint={`CPC médio ${brl(account.avgCpcBrl, { cents: true })}`}
        />
        <Kpi
          icon={Target}
          label="CPL"
          value={brl(account.cplBrl, { cents: true })}
          hint={`${account.conversions7d} leads · meta R$ 14`}
          tone="good"
        />
        <Kpi
          icon={CircleDollarSign}
          label="ROAS"
          value={`${account.roas.toFixed(1)}×`}
          hint="receita atribuída / gasto"
          tone="good"
        />
        <Kpi
          icon={Eye}
          label="Impression share"
          value={`${Math.round(account.impressionShare * 100)}%`}
          hint={`${Math.round(account.lostBudget * 100)}% perdido por verba`}
          tone="warn"
        />
        <Kpi
          icon={Ban}
          label="Negativas ativas"
          value={String(account.negatives.length)}
          hint="termos sem intenção de compra"
        />
        <Kpi
          icon={Wallet}
          label="Verba diária ativa"
          value={brl(googleCampaigns.reduce((total, c) => total + c.dailyBudgetBrl, 0))}
          hint={`${googleCampaigns.filter((c) => c.status === "ativa").length} campanhas ativas`}
        />
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs font-semibold text-amber-900">
            Leitura do período · alta temporada
          </span>
          <span className="text-[11px] text-amber-800">
            A procura por passeios cresce 41% em dez–fev. A conta perde 28% das
            impressões por orçamento — o ajuste de +14% está na Inbox (P-1039).
          </span>
        </div>
      </div>

      <GoogleAdsView
        campaigns={googleCampaigns}
        keywords={googleKeywords}
        terms={searchTerms}
        negatives={account.negatives}
        assets={account.assets}
      />

      <p className="text-[11px] text-zinc-400">
        Protótipo com dados mockados. A conexão real usará a Google Ads API com
        OAuth, projeto no Google Cloud e dry-run antes de qualquer escrita.
      </p>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  hint: string;
  tone?: "default" | "good" | "warn";
}) {
  const color =
    tone === "good"
      ? "text-emerald-700"
      : tone === "warn"
        ? "text-amber-700"
        : "text-zinc-900";

  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3 py-3 shadow-sm">
      <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-zinc-400">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${color}`}>{value}</p>
      <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">{hint}</p>
    </div>
  );
}
