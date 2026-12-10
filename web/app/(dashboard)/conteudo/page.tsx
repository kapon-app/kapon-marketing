import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clapperboard,
  Link2,
  Send,
  Sparkles,
} from "lucide-react";
import { ChannelBadge, StatusBadge, TypeBadge } from "@/components/badges";
import { OrganicPlanPanel } from "@/components/organic-plan-panel";
import { OrganicPublicationTracker } from "@/components/organic-publication-tracker";
import { isPending } from "@/lib/format";
import { listProposals, listPublications } from "@/lib/server/store";

export default function ContentPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <ContentContent />
    </Suspense>
  );
}

async function ContentContent() {
  await connection();

  const proposals = (await listProposals()).filter(
    (proposal) => proposal.organic,
  );
  const items = proposals.flatMap((proposal) => proposal.organic?.items ?? []);
  const ready = items.filter((item) => item.status === "pronto").length;
  const pendingAssets = items.length - ready;
  const pendingProposals = proposals.filter((proposal) => isPending(proposal.status));
  const publications = await listPublications();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
              Conteúdo orgânico
            </h1>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 ring-1 ring-inset ring-indigo-200">
              fase 1
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            O calendário que a IA propõe para Instagram e TikTok. Você aprova na Inbox
            e publica com o pacote pronto — nada é postado automaticamente.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-700"
        >
          Revisar propostas
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi icon={CalendarDays} label="Itens no calendário" value={String(items.length)} />
        <Kpi icon={CheckCircle2} label="Ativos prontos" value={String(ready)} tone="good" />
        <Kpi icon={Clapperboard} label="Gravar ou editar" value={String(pendingAssets)} tone="warn" />
        <Kpi icon={Send} label="Publicados" value={String(publications.length)} tone="good" />
        <Kpi icon={Sparkles} label="Propostas pendentes" value={String(pendingProposals.length)} />
      </div>

      <div className="rounded-xl border border-violet-200 bg-violet-50/60 px-4 py-3">
        <p className="flex items-center gap-2 text-xs font-semibold text-violet-900">
          <Link2 className="h-4 w-4" />
          Publicação manual nesta fase
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-violet-800">
          Ao aprovar, a IA entrega gancho, legenda, hashtags, CTA, link com UTM e o ativo
          necessário. A publicação via API só entra depois do App Review da Meta e da
          auditoria do Content Posting API do TikTok.
        </p>
      </div>

      {proposals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white/60 px-6 py-14 text-center">
          <CalendarDays className="mx-auto h-6 w-6 text-zinc-400" />
          <p className="mt-2 text-sm font-medium text-zinc-800">
            Nenhum calendário orgânico ainda
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Gere uma proposta de conteúdo para começar.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {proposals.map((proposal) => {
            const proposalPublications = publications.filter(
              (publication) => publication.proposalId === proposal.id,
            );
            const proposalItems = proposal.organic?.items ?? [];

            return (
            <section
              key={proposal.id}
              className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <ChannelBadge channel={proposal.channel} />
                <TypeBadge type={proposal.type} />
                <StatusBadge status={proposal.status} />
                <span className="font-mono text-[11px] text-zinc-400">{proposal.id}</span>
                <span className="ml-auto flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                  <span>{proposalItems.length} itens</span>
                  <span className="text-zinc-300">·</span>
                  <span>{proposalPublications.length} publicados</span>
                  <span className="text-zinc-300">·</span>
                  <span>{proposal.organic?.cadence}</span>
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold leading-snug text-zinc-900">
                    {proposal.title}
                  </h2>
                  <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-zinc-500">
                    {proposal.summary}
                  </p>
                </div>
                <Link
                  href={`/proposals/${proposal.id}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                >
                  Revisar
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-4">
                {proposal.organic && (
                  <OrganicPlanPanel plan={proposal.organic} proposalId={proposal.id} />
                )}
              </div>

              <div className="mt-4 border-t border-zinc-100 pt-4">
                <h3 className="mb-2 text-xs font-semibold text-zinc-900">Publicações</h3>
                <OrganicPublicationTracker
                  proposalId={proposal.id}
                  items={proposalItems}
                  publications={proposalPublications}
                  enabled={proposal.status === "EXECUTED"}
                />
              </div>
            </section>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-zinc-400">
        Protótipo com dados mockados. Medição prevista: link curto por canal e por
        parceiro, instalações e ativação (WhatsApp, rota ou cadastro de negócio).
      </p>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  tone = "default",
}: {
  icon: typeof CalendarDays;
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
      <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-zinc-400">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

function ContentSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="space-y-2">
        <div className="h-7 w-52 rounded bg-zinc-200" />
        <div className="h-4 w-96 rounded bg-zinc-100" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="h-16 rounded-xl bg-zinc-100" />
        <div className="h-16 rounded-xl bg-zinc-100" />
        <div className="h-16 rounded-xl bg-zinc-100" />
        <div className="h-16 rounded-xl bg-zinc-100" />
      </div>
      <div className="h-20 rounded-xl bg-violet-50" />
      <div className="h-64 rounded-xl border border-zinc-200 bg-white" />
      <div className="h-64 rounded-xl border border-zinc-200 bg-white" />
    </div>
  );
}
