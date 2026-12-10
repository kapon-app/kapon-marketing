"use client";

import { useState } from "react";
import { Heart, MessageCircle, Share2 } from "lucide-react";
import type { Channel, CreativeVariant } from "@/lib/types";

export function CreativePreview({
  channel,
  variants,
}: {
  channel: Channel;
  variants: CreativeVariant[];
}) {
  const [active, setActive] = useState(0);
  const variant = variants[active] ?? variants[0];

  if (!variant) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {variants.map((v, index) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setActive(index)}
            className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
              index === active
                ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
            }`}
          >
            <span className="font-semibold">{v.id}</span>
            <span className="ml-1.5 text-zinc-400">{v.format}</span>
          </button>
        ))}
      </div>

      <div className="flex justify-center rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        {channel === "google" ? (
          <GoogleAd variant={variant} />
        ) : channel === "tiktok" ? (
          <TikTokAd variant={variant} />
        ) : (
          <MetaAd variant={variant} />
        )}
      </div>
    </div>
  );
}

function MetaAd({ variant }: { variant: CreativeVariant }) {
  return (
    <div className="w-full max-w-[320px] overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
      <div className={`relative h-44 bg-linear-to-br ${variant.gradient}`}>
        <span className="absolute left-3 top-3 rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur">
          Kapon
        </span>
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/50 to-transparent p-3">
          <p className="text-lg font-semibold leading-tight text-white drop-shadow">
            {variant.headline}
          </p>
        </div>
      </div>
      <div className="p-3">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[10px] font-bold text-white">
            K
          </div>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold text-zinc-900">Kapon</p>
            <p className="text-[10px] text-zinc-400">Patrocinado</p>
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-zinc-600">{variant.body}</p>
        <button
          type="button"
          className="mt-2 w-full rounded-md bg-zinc-100 py-1.5 text-[11px] font-semibold text-zinc-900"
        >
          {variant.cta}
        </button>
      </div>
    </div>
  );
}

function TikTokAd({ variant }: { variant: CreativeVariant }) {
  return (
    <div
      className={`relative aspect-[9/16] w-full max-w-[230px] overflow-hidden rounded-2xl bg-linear-to-br shadow-md ${variant.gradient}`}
    >
      <div className="absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-black/20" />
      <div className="absolute left-3 top-3 rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
        Patrocinado
      </div>
      <div className="absolute bottom-16 right-2 flex flex-col items-center gap-3 text-white/90">
        <Heart className="h-5 w-5" />
        <MessageCircle className="h-5 w-5" />
        <Share2 className="h-5 w-5" />
      </div>
      <div className="absolute inset-x-0 bottom-0 p-3 text-white">
        <p className="text-sm font-semibold leading-tight">{variant.headline}</p>
        <p className="mt-1 text-[10px] leading-snug text-white/80">{variant.body}</p>
        <button
          type="button"
          className="mt-2 w-full rounded-lg bg-white py-1.5 text-[11px] font-semibold text-zinc-900"
        >
          {variant.cta}
        </button>
      </div>
    </div>
  );
}

function GoogleAd({ variant }: { variant: CreativeVariant }) {
  return (
    <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-4">
      <div className="flex items-center gap-2">
        <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600">
          Patrocinado
        </span>
        <span className="text-[11px] text-zinc-500">kapon.app › orcamento</span>
      </div>
      <p className="mt-1.5 text-base font-medium leading-snug text-blue-700">
        {variant.headline}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-zinc-600">{variant.body}</p>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-blue-700 underline">
        <span>Solicitar orçamento</span>
        <span>Profissionais verificados</span>
      </div>
    </div>
  );
}
