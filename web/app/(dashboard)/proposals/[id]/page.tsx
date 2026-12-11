import type { ReactNode } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Clock, Sparkles } from "lucide-react";
import { AuditTimeline } from "@/components/audit-timeline";
import { ChannelBadge, StatusBadge, TypeBadge } from "@/components/badges";
import { ChecksPanel } from "@/components/checks-panel";
import { CreativePreview } from "@/components/creative-preview";
import { DecisionBar } from "@/components/decision-bar";
import { DiffViewer } from "@/components/diff-viewer";
import { EvidencePanel } from "@/components/evidence-panel";
import { ExecutionList } from "@/components/execution-list";
import { ExecutionPlanPanel } from "@/components/execution-plan-panel";
import { GooglePlanPanel } from "@/components/google-plan-panel";
import { ImpactPanel } from "@/components/impact-panel";
import { OrganicPlanPanel } from "@/components/organic-plan-panel";
import { OrganicPublicationTracker } from "@/components/organic-publication-tracker";

import { brl } from "@/lib/format";
import {
  getProposalById,
  listExecutionsForProposal,
  listPublicationsForProposal,
} from "@/lib/server/store";

export default function ProposalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<ProposalSkeleton />}>
      <ProposalContent params={params} />
    </Suspense>
  );
}

async function ProposalContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const proposal = await getProposalById(id);

  if (!proposal) {
    notFound();
  }

  const executions = await listExecutionsForProposal(proposal.id);
  const publications = await listPublicationsForProposal(proposal.id);

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Propostas
        </Link>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ChannelBadge channel={proposal.channel} />
          <TypeBadge type={proposal.type} />
          <StatusBadge status={proposal.status} />
          <span className="font-mono text-[11px] text-zinc-400">{proposal.id}</span>
          {proposal.expiresInHours > 0 ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
              <Clock className="h-3.5 w-3.5" />
              expira em {proposal.expiresInHours}h
            </span>
          ) : (
            <span className="text-[11px] text-zinc-400">
              {proposal.status === "EXPIRED" ? "expirada" : "sem prazo"}
            </span>
          )}
        </div>

        <h1 className="mt-2 text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          {proposal.title}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500">{proposal.summary}</p>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            {proposal.authorAgent}
          </span>
          <span className="text-zinc-300">·</span>
          <span>{proposal.createdAt}</span>
          <span className="text-zinc-300">·</span>
          <span>
            run <span className="font-mono text-zinc-400">{proposal.runId}</span>
          </span>
          <span className="text-zinc-300">·</span>
          <span className="font-medium text-zinc-700">
            {proposal.dailySpendBrl > 0
              ? `${brl(proposal.dailySpendBrl)}/dia`
              : proposal.organic
                ? "sem gasto de mídia"
                : "sem gasto"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Section title="Checagens" hint={`${proposal.checks.length} verificações`}>
            <ChecksPanel checks={proposal.checks} />
          </Section>

          {proposal.google && (
            <Section
              title="Plano Google Ads"
              hint={`${proposal.google.keywords.length} palavras-chave`}
            >
              <GooglePlanPanel plan={proposal.google} />
            </Section>
          )}

          {proposal.organic && (
            <Section
              title="Calendário de conteúdo"
              hint={`${proposal.organic.items.length} itens · ${proposal.organic.cadence}`}
            >
              <OrganicPlanPanel
                plan={proposal.organic}
                proposalId={proposal.id}
                publications={publications}
              />
            </Section>
          )}

          <Section title="Mudanças" hint={`${proposal.diff.length} entidades`}>
            <DiffViewer groups={proposal.diff} />
          </Section>

          <Section
            title={proposal.organic ? "Plano de publicação" : "Plano de execução"}
            hint={proposal.organic ? "entrega manual" : "Google Ads API"}
          >
            <ExecutionPlanPanel proposal={proposal} />
          </Section>

          {proposal.organic && (
            <Section
              title="Publicações"
              hint={`${publications.length}/${proposal.organic.items.length} registradas`}
            >
              <OrganicPublicationTracker
                proposalId={proposal.id}
                items={proposal.organic.items}
                publications={publications}
                enabled={executions.length > 0}
              />
            </Section>
          )}

          {proposal.creatives && proposal.creatives.length > 0 && (
            <Section title="Criativos" hint={`${proposal.creatives.length} variantes`}>
              <CreativePreview channel={proposal.channel} variants={proposal.creatives} />
            </Section>
          )}

          {proposal.evidence.length > 0 && (
            <Section title="Evidências">
              <EvidencePanel items={proposal.evidence} />
            </Section>
          )}

          <Section title="Auditoria" hint="append-only">
            <AuditTimeline entries={proposal.audit} />
          </Section>

          <Section title="Execuções" hint={`${executions.length} registro(s)`}>
            <ExecutionList executions={executions} />
          </Section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <ImpactPanel proposal={proposal} />
          <DecisionBar proposal={proposal} />
        </aside>
      </div>
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
        {hint && <span className="text-[11px] text-zinc-400">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function ProposalSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="h-3 w-20 rounded bg-zinc-200" />
      <div className="flex gap-2">
        <div className="h-5 w-14 rounded bg-zinc-200" />
        <div className="h-5 w-20 rounded bg-zinc-200" />
        <div className="h-5 w-16 rounded bg-zinc-100" />
      </div>
      <div className="h-7 w-2/3 rounded bg-zinc-200" />
      <div className="h-4 w-1/2 rounded bg-zinc-100" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <div className="h-44 rounded-xl border border-zinc-200 bg-white" />
          <div className="h-56 rounded-xl border border-zinc-200 bg-white" />
          <div className="h-36 rounded-xl border border-zinc-200 bg-white" />
        </div>
        <div className="space-y-4">
          <div className="h-64 rounded-xl border border-zinc-200 bg-white" />
          <div className="h-56 rounded-xl border border-zinc-200 bg-white" />
        </div>
      </div>
    </div>
  );
}
