import { AlertTriangle, Wallet } from "lucide-react";
import { brl, metricUnit, metricValue } from "@/lib/format";
import type { Proposal } from "@/lib/types";
import { ImpactRange } from "./impact-range";

export function ImpactPanel({ proposal }: { proposal: Proposal }) {
  const { impact } = proposal;
  const confidence = Math.round(impact.confidence * 100);
  const secondaryUnit = impact.secondary ? metricUnit(impact.secondary) : "";

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-900">Impacto esperado</h2>
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
          {confidence}% de confiança
        </span>
      </div>

      <div className="mt-4 space-y-4">
        <ImpactRange metric={impact.primary} />
        {impact.secondary && (
          <div className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2">
            <span className="text-xs text-zinc-500">{impact.secondary.label}</span>
            <span className="text-sm font-semibold tabular-nums text-zinc-800">
              {metricValue(impact.secondary, impact.secondary.low)}
              <span className="mx-1 font-normal text-zinc-400">–</span>
              {metricValue(impact.secondary, impact.secondary.high)}
              {secondaryUnit && (
                <span className="ml-1 text-xs font-medium text-zinc-500">{secondaryUnit}</span>
              )}
            </span>
          </div>
        )}
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] text-zinc-500">
          <span>Confiança do modelo</span>
          <span className="tabular-nums">{confidence}%</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100">
          <div
            className="h-full rounded-full bg-zinc-800"
            style={{ width: `${confidence}%` }}
          />
        </div>
      </div>

      {proposal.risks.length > 0 && (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <p className="text-xs font-semibold text-zinc-800">Riscos</p>
          <ul className="mt-1.5 space-y-1.5">
            {proposal.risks.map((risk) => (
              <li key={risk} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-800">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                {risk}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between rounded-lg bg-zinc-900 px-3 py-2.5 text-white">
        <span className="flex items-center gap-2 text-xs text-zinc-300">
          <Wallet className="h-4 w-4" />
          {proposal.organic ? "Custo de mídia" : "Gasto previsto"}
        </span>
        <span className="text-sm font-semibold tabular-nums">
          {proposal.dailySpendBrl > 0
            ? `${brl(proposal.dailySpendBrl)}/dia`
            : proposal.organic
              ? "sem gasto de mídia"
              : "sem gasto"}
        </span>
      </div>
    </section>
  );
}
