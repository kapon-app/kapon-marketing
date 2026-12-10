import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FlaskConical,
  ListOrdered,
} from "lucide-react";
import { previewExecutionPlan } from "@/lib/server/execution";
import type { Proposal } from "@/lib/types";

const phaseLabel: Record<string, string> = {
  budget: "Orçamento",
  campaign: "Campanha",
  targeting: "Segmentação",
  ad_group: "Grupos",
  criterion: "Critérios",
  ad: "Anúncios",
  update: "Atualização",
  conteudo: "Conteúdo",
  publicacao: "Publicação",
  medicao: "Medição",
};

const modeLabel: Record<string, string> = {
  simulate: "Simulação",
  validate: "Dry-run · validateOnly",
  live: "Live",
  manual: "Manual · pacote",
};

const modeClass: Record<string, string> = {
  simulate: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  validate: "bg-sky-50 text-sky-700 ring-sky-200",
  live: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  manual: "bg-violet-50 text-violet-700 ring-violet-200",
};

/**
 * Mostra o plano concreto da execução: mutações da Google Ads API ou pacotes
 * de publicação orgânica. É derivado no servidor, sem chamadas de rede — o
 * aprovador vê o "como" antes de aprovar, não só o diff.
 */
export function ExecutionPlanPanel({ proposal }: { proposal: Proposal }) {
  const plan = previewExecutionPlan(proposal);
  const hasBlockers = plan.unsupported.length > 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
            modeClass[plan.mode] ?? modeClass.simulate
          }`}
        >
          <FlaskConical className="h-3 w-3" />
          {modeLabel[plan.mode] ?? plan.mode}
        </span>
        <span className="inline-flex items-center gap-1 rounded bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600 ring-1 ring-inset ring-zinc-200">
          <ListOrdered className="h-3 w-3" />
          {plan.mode === "manual"
            ? `${plan.mutations.length} pacote(s)`
            : `${plan.mutations.length} mutação(ões)`}
        </span>
        {plan.warnings.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
            <AlertTriangle className="h-3 w-3" />
            {plan.warnings.length} aviso(s)
          </span>
        )}
        {hasBlockers && (
          <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-inset ring-rose-200">
            <Ban className="h-3 w-3" />
            {plan.unsupported.length} pendência(s)
          </span>
        )}
      </div>

      {plan.mutations.length === 0 ? (
        <p className="rounded-lg bg-zinc-50 px-3 py-2 text-[11px] leading-relaxed text-zinc-500">
          Nenhuma operação mapeada para este modo. Em simulação, a execução continua
          registrando a decisão sem tocar na conta ou publicar conteúdo.
        </p>
      ) : (
        <ol className="space-y-1.5">
          {plan.mutations.map((mutation, index) => (
            <li
              key={`${mutation.endpoint}-${index}`}
              className="flex items-start gap-2 rounded-lg border border-zinc-100 bg-white px-2.5 py-1.5"
            >
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[9px] font-semibold text-zinc-500">
                {index + 1}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-indigo-700 ring-1 ring-inset ring-indigo-200">
                    {phaseLabel[mutation.phase] ?? mutation.phase}
                  </span>
                  <span className="text-[11px] font-medium text-zinc-700">
                    {mutation.label}
                  </span>
                </div>
                <p className="truncate font-mono text-[10px] text-zinc-400">
                  {mutation.endpoint}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}

      {plan.covered.length > 0 && (
        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-zinc-500">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          {plan.covered.length} item(ns) do diff são criados dentro do plano da
          campanha: {plan.covered.join(", ")}.
        </p>
      )}

      {plan.warnings.length > 0 && (
        <ul className="space-y-1">
          {plan.warnings.map((warning) => (
            <li
              key={warning}
              className="flex items-start gap-1.5 rounded bg-amber-50 px-2 py-1.5 text-[11px] leading-relaxed text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
              {warning}
            </li>
          ))}
        </ul>
      )}

      {hasBlockers && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-800">
            <Ban className="h-3.5 w-3.5" />
            {plan.mode === "manual" ? "Pendências para publicar" : "Pendências para validate/live"}
          </p>
          <ul className="mt-1 space-y-1">
            {plan.unsupported.map((item) => (
              <li key={item} className="text-[11px] leading-relaxed text-rose-700">
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[10px] leading-relaxed text-rose-600">
            {plan.mode === "manual"
              ? "O pacote manual continua disponível, mas o item precisa de ajuste antes de publicar."
              : "A simulação continua disponível; validate/live ficam bloqueados até a sincronização."}
          </p>
        </div>
      )}
    </div>
  );
}
