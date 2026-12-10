import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  PlayCircle,
} from "lucide-react";
import type {
  ExecutionMode,
  ExecutionRecord,
  ExecutionStatus,
} from "@/lib/server/types";

const modeLabel: Record<ExecutionMode, string> = {
  simulate: "Simulação",
  validate: "Dry-run Google Ads",
  live: "Live Google Ads",
  manual: "Publicação manual",
};

const modeClass: Record<ExecutionMode, string> = {
  simulate: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  validate: "bg-sky-50 text-sky-700 ring-sky-200",
  live: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  manual: "bg-violet-50 text-violet-700 ring-violet-200",
};

const statusLabel: Record<ExecutionStatus, string> = {
  EXECUTED: "Executada",
  DRY_RUN_PASSED: "Dry-run validado",
  FAILED: "Falhou",
};

const statusClass: Record<ExecutionStatus, string> = {
  EXECUTED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  DRY_RUN_PASSED: "bg-sky-50 text-sky-700 ring-sky-200",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
};

export function ExecutionList({
  executions,
}: {
  executions: ExecutionRecord[];
}) {
  if (executions.length === 0) {
    return (
      <p className="rounded-lg bg-zinc-50 px-3 py-2 text-[11px] leading-relaxed text-zinc-500">
        Nenhuma execução registrada. Aprovar uma proposta dispara o dry-run e a
        execução (simulada por padrão).
      </p>
    );
  }

  return (
    <ul className="space-y-2.5">
      {executions.map((execution) => {
        const pass = execution.checks.filter((check) => check.status === "pass").length;
        const warn = execution.checks.filter((check) => check.status === "warn").length;
        const fail = execution.checks.filter((check) => check.status === "fail").length;
        const Icon =
          execution.status === "FAILED"
            ? AlertTriangle
            : execution.status === "DRY_RUN_PASSED"
              ? FlaskConical
              : CheckCircle2;

        return (
          <li
            key={execution.id}
            className="rounded-lg border border-zinc-200 bg-white p-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Icon
                className={`h-4 w-4 ${
                  execution.status === "FAILED"
                    ? "text-rose-600"
                    : execution.status === "DRY_RUN_PASSED"
                      ? "text-sky-600"
                      : "text-emerald-600"
                }`}
              />
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${statusClass[execution.status]}`}
              >
                {statusLabel[execution.status]}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${modeClass[execution.mode]}`}
              >
                {modeLabel[execution.mode]}
              </span>
              <span className="font-mono text-[10px] text-zinc-400">{execution.id}</span>
              <Link
                href={`/proposals/${execution.proposalId}`}
                className="font-mono text-[10px] font-medium text-indigo-600 hover:text-indigo-800"
              >
                {execution.proposalId}
              </Link>
              <span className="ml-auto text-[10px] text-zinc-400">
                {formatDate(execution.finishedAt)}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-600">
              <span className="inline-flex items-center gap-1">
                <PlayCircle className="h-3 w-3 text-zinc-400" />
                {execution.operations.length} operações
              </span>
              <span className="text-emerald-700">{pass} ok</span>
              {warn > 0 && <span className="text-amber-700">{warn} avisos</span>}
              {fail > 0 && <span className="text-rose-700">{fail} falhas</span>}
            </div>

            {execution.error && (
              <p className="mt-2 rounded bg-rose-50 px-2 py-1.5 text-[11px] leading-relaxed text-rose-700">
                {execution.error}
              </p>
            )}

            <details className="mt-2">
              <summary className="cursor-pointer text-[10px] font-medium uppercase tracking-wide text-zinc-400 hover:text-zinc-600">
                Ver checagens e IDs externos
              </summary>
              <ul className="mt-2 space-y-1">
                {execution.checks.map((check) => (
                  <li
                    key={`${execution.id}-${check.key}`}
                    className="flex items-start gap-1.5 text-[11px] leading-snug"
                  >
                    <span
                      className={`mt-0.5 font-mono ${
                        check.status === "fail"
                          ? "text-rose-600"
                          : check.status === "warn"
                            ? "text-amber-600"
                            : "text-emerald-600"
                      }`}
                    >
                      {check.status === "pass" ? "✓" : check.status === "warn" ? "~" : "−"}
                    </span>
                    <span className="text-zinc-600">
                      <strong className="font-medium text-zinc-700">{check.label}:</strong>{" "}
                      {check.detail ?? check.status}
                    </span>
                  </li>
                ))}
              </ul>
              {execution.externalIds.length > 0 && (
                <div className="mt-2 space-y-1">
                  {execution.externalIds.map((externalId) => (
                    <p
                      key={externalId}
                      className="break-all rounded bg-zinc-50 px-2 py-1 font-mono text-[10px] text-zinc-500"
                    >
                      {externalId}
                    </p>
                  ))}
                </div>
              )}
            </details>
          </li>
        );
      })}
    </ul>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}
