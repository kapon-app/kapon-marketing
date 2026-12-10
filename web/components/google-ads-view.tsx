"use client";

import { useState } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Ban,
  CheckCheck,
  Eye,
  KeyRound,
  Megaphone,
  Plus,
  Search,
  Type,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  brl,
  keywordStatusClasses,
  keywordStatusLabel,
  matchNotation,
  matchTypeClasses,
  matchTypeLabel,
  num,
} from "@/lib/format";
import type {
  CampaignRow,
  KeywordPlanRow,
  SearchTermRow,
  SearchTermStatus,
} from "@/lib/types";

type Tab = "campanhas" | "palavras" | "termos" | "negativas";

const tabs: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "campanhas", label: "Campanhas", icon: Megaphone },
  { id: "palavras", label: "Palavras-chave", icon: KeyRound },
  { id: "termos", label: "Termos de busca", icon: Search },
  { id: "negativas", label: "Negativas e ativos", icon: Ban },
];

const campaignStatus = {
  ativa: { label: "Ativa", dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  pausada: { label: "Pausada", dot: "bg-amber-500", pill: "bg-amber-50 text-amber-800 ring-amber-200" },
  encerrada: { label: "Encerrada", dot: "bg-zinc-400", pill: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
} as const;

const termConfig: Record<
  SearchTermStatus,
  { label: string; icon: typeof Search; classes: string }
> = {
  novo: { label: "nova", icon: Plus, classes: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  monitorar: { label: "monitorar", icon: Eye, classes: "bg-amber-50 text-amber-800 ring-amber-200" },
  negativar: { label: "negativar", icon: Ban, classes: "bg-rose-50 text-rose-700 ring-rose-200" },
};

const proposalByCampaign: Record<string, string> = {
  "Prado · Search · Turismo": "P-1042",
  "Cumuruxatiba · Search · Passeios": "P-1020",
};

export function GoogleAdsView({
  campaigns,
  keywords,
  terms,
  negatives,
  assets,
}: {
  campaigns: CampaignRow[];
  keywords: KeywordPlanRow[];
  terms: SearchTermRow[];
  negatives: string[];
  assets: { headlines: string[]; descriptions: string[] };
}) {
  const [tab, setTab] = useState<Tab>("campanhas");
  const [handled, setHandled] = useState<Record<string, "keyword" | "negative">>({});
  const [toast, setToast] = useState<string | null>(null);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  }

  function handleTerm(term: string, action: "keyword" | "negative") {
    setHandled((prev) => ({ ...prev, [term]: action }));
    notify(
      action === "keyword"
        ? `"${term}" adicionada como palavra-chave (mock).`
        : `"${term}" adicionada como negativa (mock).`,
    );
  }

  const activeKeywords = keywords.filter((k) => k.status === "ativo").length;
  const newKeywords = keywords.filter((k) => k.status === "novo").length;
  const pausedKeywords = keywords.filter((k) => k.status === "pausado").length;
  const localNegatives = new Set([
    ...negatives,
    ...Object.entries(handled)
      .filter(([, action]) => action === "negative")
      .map(([term]) => term),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex flex-wrap gap-1 rounded-lg border border-zinc-200 bg-white p-1 shadow-sm"
          role="tablist"
          aria-label="Seções do Google Ads"
        >
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <span className="ml-auto text-[11px] text-zinc-400">
          {tab === "palavras" &&
            `${activeKeywords} ativas · ${newKeywords} novas · ${pausedKeywords} pausadas`}
          {tab === "termos" && `${terms.length} termos nos últimos 7 dias`}
          {tab === "negativas" && `${localNegatives.size} negativas`}
        </span>
      </div>

      {tab === "campanhas" && <CampaignsTable campaigns={campaigns} />}
      {tab === "palavras" && <KeywordsTable keywords={keywords} />}
      {tab === "termos" && (
        <SearchTermsTable terms={terms} handled={handled} onAction={handleTerm} />
      )}
      {tab === "negativas" && (
        <NegativesPanel negatives={[...localNegatives]} assets={assets} />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-40 flex max-w-sm items-start gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 shadow-lg">
          <CheckCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p className="text-xs leading-relaxed text-zinc-700">{toast}</p>
        </div>
      )}
    </div>
  );
}

function CampaignsTable({ campaigns }: { campaigns: CampaignRow[] }) {
  return (
    <Section>
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] uppercase tracking-wide text-zinc-500">
            <th className="px-4 py-2.5 font-medium">Campanha</th>
            <th className="px-4 py-2.5 font-medium">Status</th>
            <th className="px-4 py-2.5 text-right font-medium">Verba/dia</th>
            <th className="px-4 py-2.5 text-right font-medium">Gasto 7d</th>
            <th className="px-4 py-2.5 text-right font-medium">CPL</th>
            <th className="px-4 py-2.5 text-right font-medium">ROAS</th>
            <th className="px-4 py-2.5 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {campaigns.map((campaign) => {
            const status = campaignStatus[campaign.status];
            const proposal = proposalByCampaign[campaign.name];
            return (
              <tr key={campaign.id} className="transition-colors hover:bg-zinc-50/60">
                <td className="px-4 py-3">
                  <p className="font-medium text-zinc-900">{campaign.name}</p>
                  <p className="text-[11px] text-zinc-400">
                    {campaign.note ?? campaign.id}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${status.pill}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                    {status.label}
                  </span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                  {campaign.dailyBudgetBrl > 0 ? brl(campaign.dailyBudgetBrl) : "—"}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                  {campaign.spend7dBrl > 0 ? brl(campaign.spend7dBrl) : "—"}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                  {campaign.cpaBrl > 0 ? brl(campaign.cpaBrl) : "—"}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  <span
                    className={
                      campaign.roas >= 2
                        ? "font-medium text-emerald-700"
                        : "text-zinc-700"
                    }
                  >
                    {campaign.roas > 0 ? `${campaign.roas.toFixed(1)}×` : "—"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {proposal && (
                    <Link
                      href={`/proposals/${proposal}`}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      Ver proposta
                    </Link>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}

function KeywordsTable({ keywords }: { keywords: KeywordPlanRow[] }) {
  return (
    <Section>
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] uppercase tracking-wide text-zinc-500">
            <th className="px-4 py-2.5 font-medium">Palavra-chave</th>
            <th className="px-4 py-2.5 font-medium">Grupo</th>
            <th className="px-4 py-2.5 font-medium">Correspondência</th>
            <th className="px-4 py-2.5 text-right font-medium">Buscas/mês</th>
            <th className="px-4 py-2.5 text-right font-medium">CPC est.</th>
            <th className="px-4 py-2.5 font-medium">Intenção</th>
            <th className="px-4 py-2.5 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {keywords.map((keyword) => (
            <tr
              key={`${keyword.group}-${keyword.term}`}
              className="transition-colors hover:bg-zinc-50/60"
            >
              <td className="px-4 py-3 font-mono text-xs text-zinc-800">
                {matchNotation(keyword.term, keyword.matchType)}
              </td>
              <td className="px-4 py-3 text-xs text-zinc-500">{keyword.group}</td>
              <td className="px-4 py-3">
                <span
                  className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${matchTypeClasses[keyword.matchType]}`}
                >
                  {matchTypeLabel[keyword.matchType]}
                </span>
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-zinc-600">
                {num(keyword.volume)}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-zinc-600">
                {brl(keyword.cpcLow, { cents: true })}–{brl(keyword.cpcHigh, { cents: true })}
              </td>
              <td className="px-4 py-3 text-xs capitalize text-zinc-600">
                {keyword.intent === "media" ? "média" : keyword.intent}
              </td>
              <td className="px-4 py-3">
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
    </Section>
  );
}

function SearchTermsTable({
  terms,
  handled,
  onAction,
}: {
  terms: SearchTermRow[];
  handled: Record<string, "keyword" | "negative">;
  onAction: (term: string, action: "keyword" | "negative") => void;
}) {
  return (
    <Section>
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] uppercase tracking-wide text-zinc-500">
            <th className="px-4 py-2.5 font-medium">Termo pesquisado</th>
            <th className="px-4 py-2.5 font-medium">Grupo</th>
            <th className="px-4 py-2.5 text-right font-medium">Cliques</th>
            <th className="px-4 py-2.5 text-right font-medium">Custo</th>
            <th className="px-4 py-2.5 text-right font-medium">Conversões</th>
            <th className="px-4 py-2.5 font-medium">Sugestão</th>
            <th className="px-4 py-2.5 text-right font-medium">Ação</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {terms.map((term) => {
            const config = termConfig[term.status];
            const Icon = config.icon;
            const action = handled[term.term];
            return (
              <tr key={term.term} className="transition-colors hover:bg-zinc-50/60">
                <td className="px-4 py-3 font-mono text-xs text-zinc-800">
                  {term.term}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">{term.group}</td>
                <td className="px-4 py-3 text-right tabular-nums text-zinc-600">
                  {num(term.clicks)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-zinc-600">
                  {brl(term.costBrl)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-zinc-600">
                  {term.conversions}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${config.classes}`}
                  >
                    <Icon className="h-3 w-3" />
                    {config.label}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {action ? (
                    <span className="flex items-center justify-end gap-1 text-[11px] font-medium text-emerald-700">
                      <CheckCheck className="h-3.5 w-3.5" />
                      {action === "keyword" ? "palavra-chave" : "negativada"}
                    </span>
                  ) : (
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onAction(term.term, "keyword")}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-[10px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                      >
                        <Plus className="h-3 w-3" />
                        Palavra-chave
                      </button>
                      <button
                        type="button"
                        onClick={() => onAction(term.term, "negative")}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2 py-1 text-[10px] font-medium text-rose-700 transition-colors hover:bg-rose-50"
                      >
                        <Ban className="h-3 w-3" />
                        Negativar
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}

function NegativesPanel({
  negatives,
  assets,
}: {
  negatives: string[];
  assets: { headlines: string[]; descriptions: string[] };
}) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Section>
        <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3">
          <Ban className="h-4 w-4 text-rose-500" />
          <h2 className="text-sm font-semibold text-zinc-900">
            Palavras-chave negativas
          </h2>
          <span className="ml-auto text-[11px] text-zinc-400">
            {negatives.length} termos
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 p-4">
          {negatives.map((term) => (
            <span
              key={term}
              className="rounded-md bg-rose-50 px-2 py-1 font-mono text-[11px] text-rose-700 ring-1 ring-inset ring-rose-200"
            >
              −{term}
            </span>
          ))}
        </div>
        <p className="px-4 pb-4 text-[11px] leading-relaxed text-zinc-400">
          Negativas bloqueiam termos sem intenção de compra, como previsão do tempo,
          aluguel de casa e passagem aérea. São auditadas a cada ciclo do otimizador.
        </p>
      </Section>

      <Section>
        <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3">
          <Type className="h-4 w-4 text-indigo-500" />
          <h2 className="text-sm font-semibold text-zinc-900">
            Ativos do anúncio responsivo
          </h2>
          <span className="ml-auto text-[11px] text-zinc-400">
            {assets.headlines.length} títulos · {assets.descriptions.length} descrições
          </span>
        </div>
        <div className="space-y-3 p-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
              Títulos
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {assets.headlines.map((headline) => (
                <span
                  key={headline}
                  className="rounded bg-zinc-50 px-2 py-1 text-[11px] text-zinc-700 ring-1 ring-inset ring-zinc-200"
                >
                  {headline}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
              Descrições
            </p>
            <ul className="mt-1.5 space-y-1.5">
              {assets.descriptions.map((description) => (
                <li
                  key={description}
                  className="rounded bg-zinc-50 px-2 py-1.5 text-[11px] leading-relaxed text-zinc-700 ring-1 ring-inset ring-zinc-200"
                >
                  {description}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>
    </div>
  );
}

function Section({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}
