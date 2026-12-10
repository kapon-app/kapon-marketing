"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { AlertTriangle, CheckCheck, Inbox, Search } from "lucide-react";
import { isPending } from "@/lib/format";
import type { Channel, Proposal } from "@/lib/types";
import { ProposalCard } from "./proposal-card";

type Tab = "pending" | "all";
type Sort = "priority" | "expiry" | "spend";
type ChannelFilter = Channel | "all";

export function InboxView({ proposals }: { proposals: Proposal[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("pending");
  const [channel, setChannel] = useState<ChannelFilter>("all");
  const [sort, setSort] = useState<Sort>("priority");
  const [query, setQuery] = useState("");
  const [onlyAuto, setOnlyAuto] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [approved, setApproved] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [toastKind, setToastKind] = useState<"ok" | "error">("ok");
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const pendingCount = proposals.filter((p) => isPending(p.status)).length;

  const filtered = useMemo(() => {
    const list = proposals
      .filter((p) => (tab === "pending" ? isPending(p.status) : true))
      .filter((p) => (channel === "all" ? true : p.channel === channel))
      .filter((p) => (onlyAuto ? p.autoApprovable : true))
      .filter((p) => {
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.geo.toLowerCase().includes(q) ||
          p.authorAgent.toLowerCase().includes(q)
        );
      });

    return list.sort((a, b) => {
      if (sort === "priority") return b.priorityScore - a.priorityScore;
      if (sort === "expiry") return a.expiresInHours - b.expiresInHours;
      return b.dailySpendBrl - a.dailySpendBrl;
    });
  }, [proposals, tab, channel, onlyAuto, query, sort]);

  const pendingSelected = useMemo(
    () =>
      selected.filter((id) => {
        const item = proposals.find((p) => p.id === id);
        return item ? isPending(item.status) && !approved.includes(id) : false;
      }),
    [selected, proposals, approved],
  );

  const autoSelected = useMemo(
    () =>
      pendingSelected.filter((id) => proposals.find((p) => p.id === id)?.autoApprovable),
    [pendingSelected, proposals],
  );

  const allSelected = filtered.length > 0 && filtered.every((p) => selected.includes(p.id));

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function toggleSelected(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAll() {
    if (allSelected) {
      setSelected((prev) => prev.filter((id) => !filtered.some((p) => p.id === id)));
    } else {
      setSelected((prev) => Array.from(new Set([...prev, ...filtered.map((p) => p.id)])));
    }
  }

  async function decide(id: string): Promise<{ execution?: { status: string; mode: string } }> {
    const version = proposals.find((proposal) => proposal.id === id)?.version;
    const response = await fetch(`/api/proposals/${id}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve", actor: "Luciano", version }),
    });
    const data = (await response.json().catch(() => null)) as
      | {
          execution?: { status: string; mode: string };
          error?: { message?: string };
        }
      | null;

    if (!response.ok) {
      if (response.status === 409 || response.status === 410) {
        router.refresh();
      }
      throw new Error(data?.error?.message ?? "Não foi possível aprovar a proposta.");
    }

    return data ?? {};
  }

  async function bulkApprove() {
    if (autoSelected.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    const approvedNow: string[] = [];
    let failures = 0;

    for (const id of autoSelected) {
      try {
        await decide(id);
        approvedNow.push(id);
      } catch {
        failures += 1;
      }
    }

    if (approvedNow.length > 0) {
      setApproved((prev) => Array.from(new Set([...prev, ...approvedNow])));
    }
    setSelected([]);
    setBulkBusy(false);
    setToastKind(failures > 0 ? "error" : "ok");
    setToast(
      failures > 0
        ? `${approvedNow.length} aprovada(s); ${failures} falhou(aram). As demais exigem revisão manual.`
        : `${approvedNow.length} ${approvedNow.length === 1 ? "proposta aprovada" : "propostas aprovadas"}. Execução simulada concluída.`,
    );
    router.refresh();
  }

  async function quickApprove(id: string) {
    if (busyIds.includes(id)) return;
    setBusyIds((prev) => [...prev, id]);

    try {
      const data = await decide(id);
      setApproved((prev) => Array.from(new Set([...prev, id])));
      setToastKind("ok");
      setToast(
        data.execution
          ? "Proposta aprovada. Execução simulada concluída e registrada na auditoria."
          : "Proposta aprovada e registrada na auditoria.",
      );
      router.refresh();
    } catch (error) {
      setToastKind("error");
      setToast(error instanceof Error ? error.message : "Falha ao aprovar a proposta.");
    } finally {
      setBusyIds((prev) => prev.filter((item) => item !== id));
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-zinc-100 p-0.5" role="tablist" aria-label="Filtrar por status">
            <TabButton active={tab === "pending"} onClick={() => setTab("pending")}>
              Pendentes
              <span className="ml-1.5 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600 ring-1 ring-zinc-200">
                {pendingCount}
              </span>
            </TabButton>
            <TabButton active={tab === "all"} onClick={() => setTab("all")}>
              Todas
              <span className="ml-1.5 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600 ring-1 ring-zinc-200">
                {proposals.length}
              </span>
            </TabButton>
          </div>

          <div className="relative ml-auto w-full sm:w-60">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por título, ID, cidade..."
              aria-label="Buscar propostas"
              className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-8 pr-3 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <select
            value={channel}
            onChange={(event) => setChannel(event.target.value as ChannelFilter)}
            aria-label="Filtrar por canal"
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-700 focus:border-indigo-400 focus:outline-none"
          >
            <option value="all">Todos os canais</option>
            <option value="google">Google Ads</option>
            <option value="meta">Meta · Instagram/Facebook</option>
            <option value="tiktok">TikTok</option>
          </select>

          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            aria-label="Ordenar propostas"
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-700 focus:border-indigo-400 focus:outline-none"
          >
            <option value="priority">Prioridade</option>
            <option value="expiry">Expira antes</option>
            <option value="spend">Maior gasto</option>
          </select>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-zinc-100 pt-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-600">
            <input
              type="checkbox"
              checked={onlyAuto}
              onChange={(event) => setOnlyAuto(event.target.checked)}
              className="h-3.5 w-3.5 rounded border-zinc-300 accent-indigo-600"
            />
            Só elegíveis a autoaprovação
          </label>

          <button
            type="button"
            onClick={toggleAll}
            className="text-xs font-medium text-zinc-500 underline-offset-2 hover:text-zinc-800 hover:underline"
          >
            {allSelected ? "Limpar seleção" : "Selecionar todas"}
          </button>

          <span className="text-xs text-zinc-400">
            {filtered.length} {filtered.length === 1 ? "proposta" : "propostas"}
          </span>

          <button
            type="button"
            onClick={() => void bulkApprove()}
            disabled={autoSelected.length === 0 || bulkBusy}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-400"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            {bulkBusy
              ? "Aprovando..."
              : `Aprovar autoaprováveis (${autoSelected.length})`}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((proposal) => (
          <ProposalCard
            key={proposal.id}
            proposal={proposal}
            showStatus={tab === "all"}
            selected={selected.includes(proposal.id)}
            approved={approved.includes(proposal.id)}
            busy={busyIds.includes(proposal.id)}
            onSelect={toggleSelected}
            onQuickApprove={(id) => void quickApprove(id)}
          />
        ))}

        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-white/60 px-6 py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100">
              <Inbox className="h-5 w-5 text-zinc-400" />
            </div>
            <p className="mt-3 text-sm font-medium text-zinc-800">Nenhuma proposta por aqui</p>
            <p className="mt-1 max-w-xs text-xs text-zinc-500">
              Ajuste os filtros ou aguarde a IA gerar novas propostas.
            </p>
          </div>
        )}
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-40 flex max-w-sm items-start gap-2 rounded-xl border bg-white px-4 py-3 shadow-lg ${
            toastKind === "error" ? "border-rose-200" : "border-emerald-200"
          }`}
        >
          {toastKind === "error" ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <p className="text-xs leading-relaxed text-zinc-700">{toast}</p>
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
        active ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800"
      }`}
    >
      {children}
    </button>
  );
}
