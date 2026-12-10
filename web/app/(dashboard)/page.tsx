import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowUpRight } from "lucide-react";
import { InboxView } from "@/components/inbox-view";
import { GenerateProposal } from "@/components/generate-proposal";
import { brl, isPending } from "@/lib/format";
import { briefing } from "@/lib/mock-data";
import { listProposals } from "@/lib/server/store";

export default function InboxPage() {
  return (
    <Suspense fallback={<InboxSkeleton />}>
      <InboxContent />
    </Suspense>
  );
}

async function InboxContent() {
  await connection();
  const proposals = await listProposals();
  const pending = proposals.filter((p) => isPending(p.status));
  const pendingSpend = pending.reduce((total, p) => total + p.dailySpendBrl, 0);
  const withWarnings = pending.filter((p) => p.warnings > 0).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Propostas
          </h1>
          <p className="mt-1 max-w-xl text-sm text-zinc-500">
            Revise o que a IA quer executar no Google Ads e no conteúdo orgânico. Nada é
            publicado sem a sua aprovação.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Stat label="Pendentes" value={String(pending.length)} />
          <Stat label="Gasto pendente" value={`${brl(pendingSpend)}/dia`} />
          <Stat label="Com avisos" value={String(withWarnings)} tone="warn" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-2.5 text-[11px] text-indigo-900 shadow-sm">
        <span className="font-semibold">Prado · BA</span>
        <span>{briefing.vertical}</span>
        <span className="hidden sm:inline">{briefing.season}</span>
        <span className="hidden font-mono md:inline">{briefing.site}</span>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <Link
            href="/conteudo"
            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-900"
          >
            Conteúdo orgânico
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/google-ads"
            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-900"
          >
            Google Ads
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <GenerateProposal />

      <InboxView proposals={proposals} />
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "warn";
}) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 shadow-sm">
      <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">{label}</p>
      <p
        className={`mt-0.5 text-sm font-semibold tabular-nums ${
          tone === "warn" ? "text-amber-700" : "text-zinc-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function InboxSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded bg-zinc-200" />
          <div className="h-4 w-80 rounded bg-zinc-100" />
        </div>
        <div className="flex gap-2">
          <div className="h-12 w-24 rounded-lg bg-zinc-100" />
          <div className="h-12 w-28 rounded-lg bg-zinc-100" />
          <div className="h-12 w-24 rounded-lg bg-zinc-100" />
        </div>
      </div>
      <div className="h-9 rounded-xl bg-indigo-50" />
      <div className="h-28 rounded-xl border border-zinc-200 bg-white" />
      <div className="h-44 rounded-xl border border-zinc-200 bg-white" />
      <div className="h-44 rounded-xl border border-zinc-200 bg-white" />
    </div>
  );
}
