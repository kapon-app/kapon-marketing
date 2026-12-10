"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Paperclip,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

/**
 * Envio do ativo final de um item do calendário. O arquivo fica no servidor e
 * o item recebe um `assetUrl` público — é o que a publicação via API baixa.
 * Quando o formato é imagem, o painel também gera a arte on-brand sozinho.
 */
export function AssetUploader({
  proposalId,
  itemId,
  assetUrl,
  accept,
  canGenerateArt,
}: {
  proposalId: string;
  itemId: string;
  assetUrl?: string;
  accept: string;
  canGenerateArt?: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const busy = uploading || generating || pending;

  async function generateArt() {
    setError(null);
    setWarning(null);
    setGenerating(true);

    try {
      const response = await fetch(
        `/api/proposals/${proposalId}/items/${itemId}/art`,
        { method: "POST" },
      );
      const json = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setError(json.message ?? "Falha ao gerar a arte.");
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError("Falha de rede ao gerar a arte.");
    } finally {
      setGenerating(false);
    }
  }

  async function send(file: File) {
    setError(null);
    setWarning(null);
    setUploading(true);

    try {
      const body = new FormData();
      body.set("file", file);

      const response = await fetch(
        `/api/proposals/${proposalId}/items/${itemId}/asset`,
        { method: "POST", body },
      );
      const json = (await response.json()) as {
        error?: string;
        message?: string;
        publicReachable?: boolean;
      };

      if (!response.ok) {
        setError(json.message ?? "Falha ao enviar o ativo.");
        return;
      }

      if (!json.publicReachable) {
        setWarning(
          "Ativo salvo, mas a URL é local: as plataformas não conseguem baixar. Publique o painel em https antes de usar o modo live.",
        );
      }

      startTransition(() => router.refresh());
    } catch {
      setError("Falha de rede ao enviar o ativo.");
    } finally {
      setUploading(false);
    }
  }

  async function remove() {
    setError(null);
    setWarning(null);
    setUploading(true);
    try {
      const response = await fetch(
        `/api/proposals/${proposalId}/items/${itemId}/asset`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const json = (await response.json()) as { message?: string };
        setError(json.message ?? "Falha ao remover o ativo.");
        return;
      }
      startTransition(() => router.refresh());
    } catch {
      setError("Falha de rede ao remover o ativo.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2 text-[10px]">
        {assetUrl ? (
          <>
            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <Check className="h-3 w-3" />
              ativo anexado
            </span>
            <a
              href={assetUrl}
              target="_blank"
              rel="noreferrer"
              className="max-w-[220px] truncate font-mono text-[10px] text-indigo-600 underline underline-offset-2"
            >
              {assetUrl}
            </a>
            {canGenerateArt ? (
              <button
                type="button"
                onClick={generateArt}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" />
                {generating ? "gerando…" : "nova arte"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded border border-zinc-200 px-1.5 py-0.5 font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
            >
              <Upload className="h-3 w-3" />
              trocar
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded border border-zinc-200 px-1.5 py-0.5 font-medium text-zinc-500 hover:bg-zinc-50 disabled:opacity-50"
            >
              <Trash2 className="h-3 w-3" />
              remover
            </button>
          </>
        ) : (
          <>
            {canGenerateArt ? (
              <button
                type="button"
                onClick={generateArt}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" />
                {generating ? "gerando arte…" : "gerar arte"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
            >
              <Paperclip className="h-3 w-3" />
              {uploading ? "enviando…" : "anexar mídia final"}
            </button>
          </>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void send(file);
          }}
        />
      </div>

      {error ? (
        <p className="rounded bg-red-50 px-1.5 py-1 text-[10px] text-red-700 ring-1 ring-inset ring-red-200">
          {error}
        </p>
      ) : null}

      {warning ? (
        <p className="flex items-start gap-1 rounded bg-amber-50 px-1.5 py-1 text-[10px] leading-relaxed text-amber-800 ring-1 ring-inset ring-amber-200">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
          {warning}
        </p>
      ) : null}
    </div>
  );
}
