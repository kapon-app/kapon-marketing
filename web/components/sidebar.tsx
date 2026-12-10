"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  History,
  Inbox,
  Megaphone,
  Plug,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const nav = [
  { href: "/", label: "Inbox", icon: Inbox },
  { href: "/conteudo", label: "Conteúdo", icon: CalendarDays },
  { href: "/google-ads", label: "Google Ads", icon: Search },
  { href: "/campanhas", label: "Campanhas", icon: Megaphone },
  { href: "/relatorios", label: "Relatórios", icon: BarChart3 },
  { href: "/conexoes", label: "Conexões", icon: Plug },
  { href: "/guardrails", label: "Guardrails", icon: ShieldCheck },
  { href: "/historico", label: "Histórico", icon: History },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/proposals");
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Parte visual da sidebar, sem hooks — pode ser renderizada como fallback
 * estático do `<Suspense>` enquanto o contador de pendentes carrega.
 */
export function SidebarView({
  pathname,
  pendingCount,
}: {
  pathname: string;
  pendingCount?: number;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-[#0b1220] text-zinc-300 md:flex">
      <div className="flex items-center gap-3 px-5 pt-6 pb-8">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-violet-600 text-sm font-bold text-white shadow-lg shadow-indigo-950/40">
          K
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-white">Kapon</p>
          <p className="text-[11px] text-zinc-400">Turismo · Prado/BA</p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
          Operação
        </p>
        {nav.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                active
                  ? "bg-white/10 text-white ring-1 ring-white/10"
                  : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
              }`}
            >
              <Icon className={`h-[18px] w-[18px] ${active ? "text-indigo-300" : "text-zinc-500 group-hover:text-zinc-300"}`} />
              <span className="flex-1 font-medium">{item.label}</span>
              {item.href === "/conteudo" && (
                <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-violet-300 ring-1 ring-inset ring-violet-400/30">
                  orgânico
                </span>
              )}
              {item.href === "/google-ads" && (
                <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-indigo-300 ring-1 ring-inset ring-indigo-400/30">
                  fase 1
                </span>
              )}
              {item.href === "/" && (pendingCount ?? 0) > 0 && (
                <span className="rounded-full bg-indigo-500 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {pendingCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mx-3 mb-3 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Modo copiloto
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
          A IA propõe, você aprova. Nenhum gasto sem decisão.
        </p>
      </div>

      <div className="flex items-center gap-3 border-t border-white/10 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-zinc-600 to-zinc-800 text-xs font-semibold text-white ring-1 ring-white/20">
          LS
        </div>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-xs font-medium text-zinc-200">Luciano</p>
          <p className="truncate text-[11px] text-zinc-500">Aprovador</p>
        </div>
        <Sparkles className="ml-auto h-4 w-4 text-zinc-600" />
      </div>
    </aside>
  );
}

export function Sidebar({ pendingCount }: { pendingCount?: number }) {
  const pathname = usePathname();
  return <SidebarView pathname={pathname} pendingCount={pendingCount} />;
}
