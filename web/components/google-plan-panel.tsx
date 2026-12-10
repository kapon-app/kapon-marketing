import { Ban, Languages, MapPin, Search, Target, Type } from "lucide-react";
import {
  brl,
  intentClasses,
  intentLabel,
  keywordStatusClasses,
  keywordStatusLabel,
  matchNotation,
  matchTypeClasses,
  matchTypeLabel,
  num,
} from "@/lib/format";
import type { GooglePlan } from "@/lib/types";

export function GooglePlanPanel({ plan }: { plan: GooglePlan }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Info icon={Search} label="Tipo" value={plan.campaignType} />
        <Info icon={MapPin} label="Localização" value={plan.locations} />
        <Info icon={Languages} label="Idioma" value={plan.languages} />
        <Info icon={Target} label="Lance" value={plan.bidStrategy} />
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-zinc-50 px-3 py-2 text-[11px] text-zinc-500">
        <span className="font-medium text-zinc-700">{plan.account}</span>
        <span className="text-zinc-300">·</span>
        <span>{plan.network}</span>
        <span className="text-zinc-300">·</span>
        <span>
          {plan.dailyBudgetBrl
            ? `${brl(plan.dailyBudgetBrl)}/dia`
            : "sem verba adicional"}
        </span>
      </div>

      <div className="overflow-hidden rounded-lg border border-zinc-200">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[10px] uppercase tracking-wide text-zinc-500">
                <th className="px-3 py-2 font-medium">Palavra-chave</th>
                <th className="px-3 py-2 font-medium">Grupo</th>
                <th className="px-3 py-2 font-medium">Correspondência</th>
                <th className="px-3 py-2 text-right font-medium">Buscas/mês</th>
                <th className="px-3 py-2 text-right font-medium">CPC est.</th>
                <th className="px-3 py-2 font-medium">Intenção</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {plan.keywords.map((keyword) => (
                <tr key={`${keyword.group}-${keyword.term}`} className="hover:bg-zinc-50/60">
                  <td className="px-3 py-2 font-mono text-[11px] text-zinc-800">
                    {matchNotation(keyword.term, keyword.matchType)}
                  </td>
                  <td className="px-3 py-2 text-zinc-500">{keyword.group}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${matchTypeClasses[keyword.matchType]}`}
                    >
                      {matchTypeLabel[keyword.matchType]}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-zinc-600">
                    {num(keyword.volume)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-zinc-600">
                    {brl(keyword.cpcLow, { cents: true })}–{brl(keyword.cpcHigh, { cents: true })}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${intentClasses[keyword.intent]}`}
                    >
                      {intentLabel[keyword.intent]}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {keyword.status ? (
                      <span
                        className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${keywordStatusClasses[keyword.status]}`}
                      >
                        {keywordStatusLabel[keyword.status]}
                      </span>
                    ) : (
                      <span className="text-zinc-300">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-600">
          <Ban className="h-3.5 w-3.5 text-rose-500" />
          Palavras-chave negativas ({plan.negatives.length})
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {plan.negatives.map((term) => (
            <span
              key={term}
              className="rounded-md bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] text-rose-700 ring-1 ring-inset ring-rose-200"
            >
              −{term}
            </span>
          ))}
        </div>
      </div>

      {plan.assets && (
        <details className="rounded-lg border border-zinc-200 bg-zinc-50/40">
          <summary className="flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[11px] font-medium text-zinc-700">
            <Type className="h-3.5 w-3.5 text-indigo-500" />
            Ativos do anúncio responsivo
            <span className="font-normal text-zinc-400">
              {plan.assets.headlines.length} títulos · {plan.assets.descriptions.length} descrições
            </span>
          </summary>
          <div className="grid grid-cols-1 gap-3 border-t border-zinc-200 px-3 py-3 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                Títulos
              </p>
              <ul className="mt-1.5 space-y-1">
                {plan.assets.headlines.map((headline) => (
                  <li
                    key={headline}
                    className="rounded bg-white px-2 py-1 text-[11px] text-zinc-700 ring-1 ring-zinc-200"
                  >
                    {headline}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                Descrições
              </p>
              <ul className="mt-1.5 space-y-1">
                {plan.assets.descriptions.map((description) => (
                  <li
                    key={description}
                    className="rounded bg-white px-2 py-1 text-[11px] leading-relaxed text-zinc-700 ring-1 ring-zinc-200"
                  >
                    {description}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </details>
      )}
    </div>
  );
}

function Info({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Search;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2">
      <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-zinc-400">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <p className="mt-0.5 text-[11px] font-medium leading-snug text-zinc-800">{value}</p>
    </div>
  );
}
