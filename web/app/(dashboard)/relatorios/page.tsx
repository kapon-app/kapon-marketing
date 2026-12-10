import { brl, num } from "@/lib/format";
import { briefing, report } from "@/lib/mock-data";

export default function ReportsPage() {
  const maxLeads = Math.max(...report.daily.map((d) => d.leads));
  const maxSpend = Math.max(...report.byLine.map((line) => line.spend));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Relatórios
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Últimos 7 dias · Google Ads · {briefing.city}/{briefing.state}. Atualizado
            diariamente.
          </p>
        </div>
        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
          {briefing.season}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Gasto" value={brl(report.spend7d)} />
        <Kpi label="Leads" value={num(report.leads7d)} />
        <Kpi label="CPL" value={brl(report.cpl, { cents: true })} tone="good" />
        <Kpi label="ROAS" value={`${report.roas.toFixed(1)}×`} tone="good" />
        <Kpi
          label="Match rate"
          value={`${Math.round(report.matchRate * 100)}%`}
          tone="warn"
        />
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Leads por dia</h2>
            <p className="text-[11px] text-zinc-400">
              Barras = leads · passe o mouse para ver o gasto do dia
            </p>
          </div>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
            pico: {num(maxLeads)} leads
          </span>
        </div>

        <div className="mt-5 flex h-48 items-end gap-2 sm:gap-4">
          {report.daily.map((day) => (
            <div
              key={day.day}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
            >
              <div className="flex w-full flex-1 items-end">
                <div
                  className="group relative w-full rounded-t-md bg-linear-to-t from-indigo-500 to-violet-400 transition-all hover:from-indigo-600 hover:to-violet-500"
                  style={{ height: `${(day.leads / maxLeads) * 100}%` }}
                  title={`${num(day.leads)} leads · ${brl(day.spend)}`}
                >
                  <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-medium tabular-nums text-zinc-400">
                    {num(day.leads)}
                  </span>
                </div>
              </div>
              <span className="text-[11px] text-zinc-500">{day.day}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-900">Onde o dinheiro foi</h3>
            <span className="text-[10px] uppercase tracking-wide text-zinc-400">
              por linha
            </span>
          </div>
          <ul className="mt-3 space-y-2.5">
            {report.byLine.map((line) => (
              <li key={line.label}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-600">{line.label}</span>
                  <span className="font-medium tabular-nums text-zinc-900">
                    {brl(line.spend)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-linear-to-r from-indigo-400 to-violet-500"
                    style={{ width: `${(line.spend / maxSpend) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-amber-900">Atenção</h3>
            <p className="mt-2 text-xs leading-relaxed text-amber-800">
              A conta perde 28% das impressões por orçamento em passeios. O ajuste de
              +14% está na Inbox (P-1039) e cabe na política de autoaprovação.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-semibold text-zinc-900">Sazonalidade</h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-600">
              Dez–fev concentra 41% da demanda anual de turismo em Prado. A verba é
              protegida por um teto diário específico de alta temporada.
            </p>
            <p className="mt-2 text-[11px] text-zinc-400">
              Fase 1 combina conteúdo orgânico (Instagram/TikTok) e Google Ads. O
              impulsionamento pago em Meta/TikTok fica para a fase 2.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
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
      <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">
        {label}
      </p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}
