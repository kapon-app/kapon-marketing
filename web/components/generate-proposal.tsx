"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";

const FOCUS_OPTIONS = [
  { value: "equilibrado", label: "Equilibrado" },
  { value: "descoberta", label: "Descoberta" },
  { value: "conversao", label: "Conversão" },
  { value: "prova", label: "Prova local" },
] as const;

export function GenerateProposal() {
  const router = useRouter();
  const [focus, setFocus] = useState<string>("equilibrado");
  const [items, setItems] = useState<number>(6);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ focus, items }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          data?.error?.message ?? "Não foi possível gerar a proposta.",
        );
      }
      const id = data?.proposal?.id;
      if (typeof id === "string") {
        router.push(`/proposals/${id}`);
        router.refresh();
      } else {
        router.refresh();
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Não foi possível gerar a proposta.",
      );
      setLoading(false);
    }
  }

  return (
    <section className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 shadow-sm">
      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-end gap-3"
        aria-busy={loading}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 ring-1 ring-inset ring-indigo-200">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-zinc-900">Gerar novo ciclo</p>
            <p className="text-[11px] leading-relaxed text-zinc-600">
              Monta um calendário de Instagram com gancho, legenda, hashtags, CTA e
              datas. Entra como proposta pendente para revisão.
            </p>
          </div>
        </div>

        <label className="text-[11px] font-medium text-zinc-600">
          Foco
          <select
            value={focus}
            onChange={(event) => setFocus(event.target.value)}
            disabled={loading}
            className="mt-1 block rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-800 shadow-sm focus:border-indigo-400 focus:outline-none"
          >
            {FOCUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-[11px] font-medium text-zinc-600">
          Peças
          <select
            value={items}
            onChange={(event) => setItems(Number(event.target.value))}
            disabled={loading}
            className="mt-1 block rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-800 shadow-sm focus:border-indigo-400 focus:outline-none"
          >
            {[4, 6, 8, 10].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {loading ? "Gerando…" : "Gerar proposta"}
        </button>
      </form>

      {error ? (
        <p className="mt-2 text-[11px] font-medium text-rose-700">{error}</p>
      ) : null}
    </section>
  );
}
