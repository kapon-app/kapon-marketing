import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { ArrowUpRight, Camera, Info } from "lucide-react";
import { num } from "@/lib/format";
import {
  readInstagramReport,
  type InstagramMediaRow,
} from "@/lib/server/instagram-insights";

export default function ReportsPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
          Relatórios
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500">
          Instagram · leitura direta da Graph API. Orgânico medido, sem número
          inventado.
        </p>
      </div>

      <Suspense fallback={<ReportsSkeleton />}>
        <ReportsContent />
      </Suspense>
    </div>
  );
}

async function ReportsContent() {
  await io();
  const report = await readInstagramReport();

  if (!report.connected) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
        <p className="font-semibold">Instagram não conectado.</p>
        <p className="mt-1 text-[13px] leading-relaxed text-amber-800">
          {report.error}
        </p>
        <Link
          href="/conexoes"
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-700"
        >
          Ir para Conexões
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </section>
    );
  }

  if (report.error) {
    return (
      <section className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-900">
        <p className="font-semibold">A leitura do Instagram falhou.</p>
        <p className="mt-1 text-[13px] leading-relaxed text-rose-800">
          {report.error}
        </p>
      </section>
    );
  }

  const account = report.account;
  const media = report.media;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-[11px] text-zinc-500 shadow-sm">
        <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800">
          <Camera className="h-3.5 w-3.5 text-fuchsia-600" />
          @{account?.username}
        </span>
        <span className="font-mono text-zinc-400">{account?.id}</span>
        <span>{num(account?.mediaCount ?? 0)} publicações</span>
        <span className="ml-auto">
          janela: {report.windowDays} dias · atualizado{" "}
          {formatDateTime(report.fetchedAt)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label="Seguidores" value={num(account?.followers ?? 0)} />
        <Kpi label="Alcance 7d" value={metric(report.reach)} />
        <Kpi label="Visitas ao perfil" value={metric(report.profileViews)} />
        <Kpi label="Cliques no site" value={metric(report.websiteClicks)} />
        <Kpi label="Interações 7d" value={metric(report.interactions)} />
        <Kpi label="Posts lidos" value={num(media.length)} />
      </div>

      {report.stories.length > 0 ? (
        <section className="rounded-xl border border-fuchsia-200 bg-fuchsia-50/40 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-900">Stories ativos</h2>
            <span className="text-[11px] text-zinc-500">
              {report.stories.length} no ar · expiram em 24h
            </span>
          </div>
          <ul className="mt-2 divide-y divide-fuchsia-100">
            {report.stories.map((story) => (
              <li
                key={story.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-xs text-zinc-600"
              >
                <span className="font-medium text-zinc-800">
                  {formatDateTime(story.timestamp)}
                </span>
                <span>Alcance {metric(story.reach)}</span>
                <span>Compart. {metric(story.shares)}</span>
                <span>Interações {metric(story.interactions)}</span>
                {story.insightsError ? (
                  <span
                    className="text-[10px] text-amber-600"
                    title={story.insightsError}
                  >
                    insights indisponíveis
                  </span>
                ) : null}
                {story.permalink ? (
                  <a
                    href={story.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-fuchsia-700 hover:text-fuchsia-900"
                  >
                    Ver story
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-900">
            Últimas publicações
          </h2>
          <span className="text-[11px] text-zinc-400">
            curtidas e comentários vêm do post; alcance e salvos, dos insights
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead>
              <tr className="border-y border-zinc-200 bg-zinc-50/70 text-[11px] uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-2.5 font-medium">Publicação</th>
                <th className="px-4 py-2.5 font-medium">Tipo</th>
                <th className="px-4 py-2.5 font-medium">Data</th>
                <th className="px-4 py-2.5 text-right font-medium">Curtidas</th>
                <th className="px-4 py-2.5 text-right font-medium">Coment.</th>
                <th className="px-4 py-2.5 text-right font-medium">Alcance</th>
                <th className="px-4 py-2.5 text-right font-medium">Salvos</th>
                <th className="px-4 py-2.5 text-right font-medium">Compart.</th>
                <th className="px-4 py-2.5 text-right font-medium">Interações</th>
                <th className="px-4 py-2.5 text-right font-medium">Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {media.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-zinc-500">
                    Nenhuma publicação retornada pela conta.
                  </td>
                </tr>
              ) : (
                media.map((item) => <MediaRow key={item.id} item={item} />)
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-zinc-400">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Fonte: Instagram Graph API. A Meta libera métricas de conta conforme o
        tamanho e o tipo do perfil — quando não libera, a coluna fica “—”. Stories
        saem do ar em 24h. Google Ads segue sem acesso de produção, então não há
        número de mídia paga nesta página.
      </p>
    </div>
  );
}

function MediaRow({ item }: { item: InstagramMediaRow }) {
  const caption = item.caption.trim();
  return (
    <tr className="transition-colors hover:bg-zinc-50/60">
      <td className="max-w-[320px] px-4 py-3">
        <p className="truncate text-zinc-800" title={caption}>
          {caption || "(sem legenda)"}
        </p>
        <p className="mt-0.5 text-[11px] text-zinc-400">
          {item.publication
            ? `Kapon · ${item.publication.proposalId} · ${item.publication.itemId}`
            : "manual"}
        </p>
        {item.insightsError ? (
          <p
            className="mt-0.5 truncate text-[10px] text-amber-600"
            title={item.insightsError}
          >
            insights indisponíveis: {item.insightsError}
          </p>
        ) : null}
      </td>
      <td className="px-4 py-3">
        <span className="inline-flex rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 ring-1 ring-inset ring-zinc-200">
          {item.format}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-[12px] text-zinc-600">
        {formatDateTime(item.timestamp)}
      </td>
      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
        {num(item.likeCount)}
      </td>
      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
        {num(item.commentsCount)}
      </td>
      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
        {metric(item.reach)}
      </td>
      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
        {metric(item.saved)}
      </td>
      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
        {metric(item.shares)}
      </td>
      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
        {metric(item.interactions)}
      </td>
      <td className="px-4 py-3 text-right">
        {item.permalink ? (
          <a
            href={item.permalink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900"
          >
            Ver
            <ArrowUpRight className="h-3 w-3" />
          </a>
        ) : (
          <span className="text-[11px] text-zinc-400">—</span>
        )}
      </td>
    </tr>
  );
}

function metric(value: number | null | undefined): string {
  return typeof value === "number" ? num(value) : "—";
}

function formatDateTime(value: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Bahia",
  }).format(date);
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3 py-3 shadow-sm">
      <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-zinc-900">
        {value}
      </p>
    </div>
  );
}

function ReportsSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <div className="h-10 animate-pulse rounded-xl border border-zinc-200 bg-white" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-[62px] animate-pulse rounded-xl border border-zinc-200 bg-white"
          />
        ))}
      </div>
      <div className="h-56 animate-pulse rounded-xl border border-zinc-200 bg-white" />
      <span className="sr-only">Lendo o Instagram…</span>
    </div>
  );
}
