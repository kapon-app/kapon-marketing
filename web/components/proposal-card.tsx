"use client";

import Link from "next/link";
import { Check, ChevronRight, Sparkles } from "lucide-react";
import { brl, isPending, metricUnit, metricValue } from "@/lib/format";
import type { ImpactMetric, Proposal } from "@/lib/types";
import { ChannelBadge, StatusBadge, TypeBadge, WarningsBadge } from "./badges";

function inlineImpact(metric: ImpactMetric) {
  const unit = metricUnit(metric);
  return `${metricValue(metric, metric.low)}–${metricValue(metric, metric.high)}${unit ? ` ${unit}` : ""}`;
}

export function ProposalCard({
  proposal,
  selected,
  showStatus,
  approved,
  busy,
  onSelect,
  onQuickApprove,
}: {
  proposal: Proposal;
  selected?: boolean;
  showStatus?: boolean;
  approved?: boolean;
  busy?: boolean;
  onSelect?: (id: string) => void;
  onQuickApprove?: (id: string) => void;
}) {
  const pending = isPending(proposal.status);
  const canApprove = pending && proposal.autoApprovable && !approved;

  return (
    <article
      className={`group relative rounded-xl border bg-white p-4 shadow-sm transition-all hover:shadow-md sm:p-5 ${
        selected ? "border-indigo-400 ring-2 ring-indigo-100" : "border-zinc-200 hover:border-indigo-200"
      }`}
    >
      <div className="flex items-start gap-3">
        {onSelect && (
          <input
            type="checkbox"
            checked={!!selected}
            onChange={() => onSelect(proposal.id)}
            aria-label={`Selecionar proposta ${proposal.id}`}
            className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-zinc-300 text-indigo-600 accent-indigo-600"
          />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <ChannelBadge channel={proposal.channel} />
            <TypeBadge type={proposal.type} />
            {showStatus && <StatusBadge status={proposal.status} />}
            <span className="text-[11px] text-zinc-400">{proposal.geo}</span>
            <span className="ml-auto flex items-center gap-2">
              <span className="text-xs font-semibold tabular-nums text-zinc-700">
                {proposal.dailySpendBrl > 0 ? `${brl(proposal.dailySpendBrl)}/dia` : "sem gasto"}
              </span>
              <WarningsBadge count={proposal.warnings} />
            </span>
          </div>

          <Link href={`/proposals/${proposal.id}`} className="mt-2 block">
            <h3 className="text-[15px] font-semibold leading-snug text-zinc-900 transition-colors group-hover:text-indigo-700">
              {proposal.title}
            </h3>
          </Link>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
            <span className="font-medium text-zinc-700">
              +{inlineImpact(proposal.impact.primary)}
            </span>
            {proposal.impact.secondary && (
              <>
                <span className="text-zinc-300">·</span>
                <span>
                  {proposal.impact.secondary.label}{" "}
                  {inlineImpact(proposal.impact.secondary)}
                </span>
              </>
            )}
            <span className="text-zinc-300">·</span>
            <span>conf. {Math.round(proposal.impact.confidence * 100)}%</span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              <span className="font-medium text-zinc-600">{proposal.authorAgent}</span>
              <span className="text-zinc-300">·</span>
              <span>{proposal.createdAt}</span>
              {proposal.autoApprovable && (
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  auto
                </span>
              )}
              {proposal.status === "EXPIRED" && (
                <span className="text-zinc-400">· expirada</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/proposals/${proposal.id}`}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              >
                Revisar
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
              {approved ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  <Check className="h-3.5 w-3.5" />
                  Aprovada
                </span>
              ) : (
                canApprove && (
                  <button
                    type="button"
                    onClick={() => onQuickApprove?.(proposal.id)}
                    disabled={busy}
                    className="rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-700 disabled:bg-zinc-400"
                  >
                    {busy ? "Aprovando..." : proposal.requiresDual ? "Aprovar 1/2" : "Aprovar"}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
