"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";

/**
 * Kit de distribuição de um item já publicado: atalho para o post, envio por
 * WhatsApp com legenda pronta e cópia do texto. Publicar é metade do trabalho;
 * sem distribuição a peça não circula.
 */
export function ShareKit({
  postUrl,
  caption,
}: {
  postUrl: string;
  caption: string;
}) {
  const [copied, setCopied] = useState(false);
  const text = `${caption.trim()}\n\n${postUrl}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(text)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard bloqueado: o link do post continua acessível
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-md bg-emerald-50/70 px-2 py-1.5 text-[10px] ring-1 ring-inset ring-emerald-200">
      <span className="font-semibold text-emerald-800">Distribuir</span>
      <a
        href={postUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-white px-1.5 py-0.5 font-medium text-emerald-700 hover:bg-emerald-50"
      >
        Ver post
        <ExternalLink className="h-3 w-3" />
      </a>
      <a
        href={whatsapp}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-white px-1.5 py-0.5 font-medium text-emerald-700 hover:bg-emerald-50"
      >
        <Share2 className="h-3 w-3" />
        WhatsApp
      </a>
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-white px-1.5 py-0.5 font-medium text-emerald-700 hover:bg-emerald-50"
      >
        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
        {copied ? "copiado" : "copiar legenda"}
      </button>
      <span className="text-emerald-700/70">status, grupos e base do Kapon</span>
    </div>
  );
}
