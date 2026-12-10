"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  Send,
  X,
} from "lucide-react";
import {
  organicFormatLabel,
  organicPlatformLabel,
} from "@/lib/format";
import type { ContentPublication } from "@/lib/server/types";
import type { OrganicContentItem } from "@/lib/types";

export function OrganicPublicationTracker({
  proposalId,
  items,
  publications,
  enabled,
}: {
  proposalId: string;
  items: OrganicContentItem[];
  publications: ContentPublication[];
  enabled: boolean;
}) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const published = publications.length;

  async function submit(event: React.FormEvent, item: OrganicContentItem) {
    event.preventDefault();
    const postUrl = (urls[item.id] ?? "").trim();
    if (!postUrl) {
      setError("Informe a URL do post publicado.");
      return;
    }

    setBusyId(item.id);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/proposals/${proposalId}/publications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: item.id,
          postUrl,
          note: (notes[item.id] ?? "").trim() || undefined,
          actor: "Luciano",
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;

      if (!response.ok) {
        setError(data?.error?.message ?? "Não foi possível registrar a publicação.");
        return;
      }

      setSuccess(`${item.id} registrado. O link já aparece na auditoria e no calendário.`);
      setOpenId(null);
      setUrls((prev) => ({ ...prev, [item.id]: "" }));
      setNotes((prev) => ({ ...prev, [item.id]: "" }));
      router.refresh();
    } catch {
      setError("Falha de rede ao registrar a publicação.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] leading-relaxed text-zinc-500">
          Publique o item manualmente e cole a URL real. O registro liga o post ao item
          aprovado e entra na auditoria.
        </p>
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
          {published}/{items.length} publicados
        </span>
      </div>

      {!enabled && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
          Aprove e execute a proposta para liberar o registro das publicações.
        </p>
      )}

      {error && (
        <p className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] leading-relaxed text-rose-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}

      {success && (
        <p className="flex items-start gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] leading-relaxed text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {success}
        </p>
      )}

      <ul className="space-y-2">
        {items.map((item) => {
          const publication = publications.find((entry) => entry.itemId === item.id);
          const isOpen = openId === item.id;
          const isBusy = busyId === item.id;

          return (
            <li
              key={item.id}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2.5"
            >
              <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium text-zinc-500">
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-semibold text-zinc-600">
                      {item.id}
                    </span>
                    <span>{organicPlatformLabel[item.platform]}</span>
                    <span className="text-zinc-300">·</span>
                    <span>{organicFormatLabel[item.format]}</span>
                    <span className="text-zinc-300">·</span>
                    <span>{item.publishAt}</span>
                  </p>
                  <p className="mt-1 truncate text-xs font-medium text-zinc-800">
                    {item.hook}
                  </p>
                </div>

                {publication ? (
                  <a
                    href={publication.postUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100"
                  >
                    Ver post
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : enabled ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenId(isOpen ? null : item.id);
                      setError(null);
                      setSuccess(null);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                  >
                    {isOpen ? <X className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
                    {isOpen ? "Fechar" : "Registrar"}
                  </button>
                ) : (
                  <span className="shrink-0 rounded bg-zinc-100 px-2 py-1 text-[10px] font-medium text-zinc-500">
                    aguardando execução
                  </span>
                )}
              </div>

              {publication && (
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-zinc-500">
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  <span>publicado em {formatDate(publication.recordedAt)}</span>
                  <span className="text-zinc-300">·</span>
                  <span>{publication.actor}</span>
                  {publication.note && (
                    <>
                      <span className="text-zinc-300">·</span>
                      <span>{publication.note}</span>
                    </>
                  )}
                  <span className="min-w-0 truncate font-mono text-[10px] text-zinc-400">
                    {publication.postUrl}
                  </span>
                </p>
              )}

              {!publication && enabled && isOpen && (
                <form
                  onSubmit={(event) => void submit(event, item)}
                  className="mt-2 space-y-2 border-t border-zinc-100 pt-2"
                >
                  <input
                    type="url"
                    required
                    value={urls[item.id] ?? ""}
                    onChange={(event) =>
                      setUrls((prev) => ({ ...prev, [item.id]: event.target.value }))
                    }
                    placeholder="https://www.instagram.com/p/..."
                    aria-label={`URL do post ${item.id}`}
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={notes[item.id] ?? ""}
                    onChange={(event) =>
                      setNotes((prev) => ({ ...prev, [item.id]: event.target.value }))
                    }
                    placeholder="Observação (opcional): parceiro, alcance inicial..."
                    aria-label={`Observação da publicação ${item.id}`}
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-400 focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Send className="h-3 w-3" />
                      )}
                      Salvar publicação
                    </button>
                  </div>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </div>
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
