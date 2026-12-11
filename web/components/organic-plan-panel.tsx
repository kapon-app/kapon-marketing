import {
  BarChart3,
  CalendarDays,
  Camera,
  Clapperboard,
  Link2,
  Music2,
  Repeat2,
  Target,
  ThumbsUp,
  Users,
} from "lucide-react";
import {
  organicFormatLabel,
  organicItemStatusClasses,
  organicItemStatusLabel,
  organicPillarClasses,
  organicPillarLabel,
  organicPlatformClasses,
  organicPlatformLabel,
} from "@/lib/format";
import type { OrganicPlan, OrganicPlatform } from "@/lib/types";
import type { ContentPublication } from "@/lib/server/types";
import { AssetUploader } from "./asset-uploader";
import { ShareKit } from "./share-kit";

const platformIcon = {
  instagram: Camera,
  facebook: ThumbsUp,
  tiktok: Music2,
} as const;

/**
 * Calendário editorial da proposta. É a visão que o aprovador usa para decidir:
 * gancho, legenda, hashtags, CTA, link, ativo, janela e KPI de cada item.
 * Com `proposalId`, cada item ganha o envio do ativo final.
 */
export function OrganicPlanPanel({
  plan,
  proposalId,
  publications,
}: {
  plan: OrganicPlan;
  proposalId?: string;
  publications?: ContentPublication[];
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Info icon={Target} label="Objetivo" value={plan.objective} />
        <Info icon={Users} label="Público" value={plan.audience} />
        <Info icon={Repeat2} label="Cadência" value={plan.cadence} />
        <Info
          icon={Link2}
          label="Publicação"
          value={plan.mode === "manual" ? "Manual · pacote pronto" : "Via API"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-zinc-50 px-3 py-2 text-[11px] text-zinc-500 ring-1 ring-inset ring-zinc-200">
        <Link2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
        <span className="font-medium text-zinc-700">Link de instalação</span>
        <span className="min-w-0 truncate font-mono text-[10px] text-zinc-500">
          {plan.link}
        </span>
      </div>

      <ol className="space-y-2">
        {plan.items.map((item) => {
          const Icon = platformIcon[item.platform as OrganicPlatform];
          const publication = publications?.find((p) => p.itemId === item.id);
          return (
            <li
              key={item.id}
              className="overflow-hidden rounded-lg border border-zinc-200 bg-white"
            >
              <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-100 bg-zinc-50/60 px-3 py-2">
                <Icon className="h-3.5 w-3.5 text-zinc-500" aria-hidden />
                <span
                  className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${organicPlatformClasses[item.platform]}`}
                >
                  {organicPlatformLabel[item.platform]}
                </span>
                <span className="inline-flex rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 ring-1 ring-inset ring-zinc-200">
                  {organicFormatLabel[item.format]}
                </span>
                <span
                  className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${organicPillarClasses[item.pillar]}`}
                >
                  {organicPillarLabel[item.pillar]}
                </span>
                <span
                  className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${organicItemStatusClasses[item.status]}`}
                >
                  {organicItemStatusLabel[item.status]}
                </span>
                <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-medium text-zinc-500">
                  <CalendarDays className="h-3 w-3" />
                  {item.publishAt}
                </span>
              </div>

              <div className="space-y-2 px-3 py-2.5">
                <p className="text-sm font-semibold leading-snug text-zinc-900">
                  {item.hook}
                </p>
                <p className="line-clamp-3 text-[11px] leading-relaxed text-zinc-600">
                  {item.caption}
                </p>

                <div className="flex flex-wrap gap-1">
                  {item.hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] text-indigo-700 ring-1 ring-inset ring-indigo-200"
                    >
                      #{tag.replace(/^#/, "")}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <Clapperboard className="h-3 w-3 text-zinc-400" />
                    {item.asset}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <BarChart3 className="h-3 w-3 text-zinc-400" />
                    KPI: {item.kpi}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded bg-zinc-50 px-2 py-1.5 text-[10px] ring-1 ring-inset ring-zinc-200">
                  <span className="font-semibold text-zinc-700">{item.cta}</span>
                  <span className="text-zinc-300">·</span>
                  <span className="min-w-0 truncate font-mono text-[10px] text-zinc-500">
                    {item.link}
                  </span>
                </div>

                {publication ? (
                  <ShareKit postUrl={publication.postUrl} caption={item.caption} />
                ) : null}

                {proposalId && !publication ? (
                  <AssetUploader
                    proposalId={proposalId}
                    itemId={item.id}
                    assetUrl={item.assetUrl}
                    canGenerateArt={
                      item.platform === "instagram" &&
                      (item.format === "feed" ||
                        item.format === "carrossel" ||
                        item.format === "stories")
                    }
                    accept={
                      item.platform === "tiktok"
                        ? "video/mp4,video/quicktime"
                        : "image/jpeg,image/png,video/mp4,video/quicktime"
                    }
                  />
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-2.5">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-900">
          <BarChart3 className="h-3.5 w-3.5" />
          Medição do ciclo
        </p>
        <ul className="mt-1.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
          {plan.measurement.map((metric) => (
            <li key={metric} className="text-[11px] leading-relaxed text-indigo-800">
              · {metric}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Info({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Target;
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
