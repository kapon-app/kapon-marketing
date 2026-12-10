import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { StatusBadge } from "@/components/badges";
import { ExecutionList } from "@/components/execution-list";
import { listExecutions, listProposals } from "@/lib/server/store";

export default function HistoryPage() {
  return (
    <Suspense fallback={<HistorySkeleton />}>
      <HistoryContent />
    </Suspense>
  );
}

async function HistoryContent() {
  await connection();
  const proposals = await listProposals();
  const executions = await listExecutions();
  const rows = proposals.flatMap((proposal) =>
    proposal.audit.map((entry, index) => ({
      ...entry,
      key: `${proposal.id}-${index}`,
      proposalId: proposal.id,
      title: proposal.title,
      status: proposal.status,
    })),
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">Histórico</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Trilha de auditoria de todas as decisões e execuções. Registros são imutáveis.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-2.5 font-medium">Quando</th>
                <th className="px-4 py-2.5 font-medium">Proposta</th>
                <th className="px-4 py-2.5 font-medium">Ação</th>
                <th className="px-4 py-2.5 font-medium">Autor</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map((row) => (
                <tr key={row.key} className="transition-colors hover:bg-zinc-50/60">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-500">{row.at}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/proposals/${row.proposalId}`}
                      className="font-medium text-zinc-900 hover:text-indigo-700"
                    >
                      {row.title}
                    </Link>
                    <p className="font-mono text-[11px] text-zinc-400">{row.proposalId}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs text-zinc-700">{row.action}</p>
                    {row.detail && (
                      <p className="font-mono text-[11px] text-zinc-400">{row.detail}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-600">{row.actor}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Execuções de mídia</h2>
            <p className="text-[11px] text-zinc-400">
              Dry-run, simulação e escrita real registrados com IDs externos.
            </p>
          </div>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
            {executions.length} registro(s)
          </span>
        </div>
        <ExecutionList executions={executions} />
      </section>
    </div>
  );
}

function HistorySkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="space-y-2">
        <div className="h-7 w-36 rounded bg-zinc-200" />
        <div className="h-4 w-96 rounded bg-zinc-100" />
      </div>
      <div className="h-72 rounded-xl border border-zinc-200 bg-white" />
      <div className="h-52 rounded-xl border border-zinc-200 bg-white" />
    </div>
  );
}
