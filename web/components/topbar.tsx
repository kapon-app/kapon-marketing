"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";

const titles: Record<string, string> = {
  "/": "Propostas",
  "/google-ads": "Google Ads",
  "/campanhas": "Campanhas",
  "/relatorios": "Relatórios",
  "/guardrails": "Guardrails",
  "/historico": "Histórico",
};

/** Rotas que ainda exibem números ilustrativos, não medidos. */
const mockRoutes = new Set(["/google-ads", "/relatorios", "/guardrails"]);

/**
 * Parte visual da topbar, sem hooks — usada como fallback estático do
 * `<Suspense>` enquanto o título baseado na rota carrega.
 */
export function TopbarView({ title, mock = false }: { title: string; mock?: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/80 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 md:hidden">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white">
            K
          </span>
          <span className="text-sm font-semibold text-zinc-900">Kapon</span>
        </Link>

        <div className="hidden items-center gap-2 text-sm md:flex">
          <span className="text-zinc-500">Kapon · Prado/BA</span>
          <span className="text-zinc-300">/</span>
          <span className="font-medium text-zinc-900">{title}</span>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {mock ? (
            <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 sm:inline">
              Demonstração · números ilustrativos
            </span>
          ) : null}
          <button
            type="button"
            className="relative flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Notificações"
          >
            <Bell className="h-[18px] w-[18px]" />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-rose-500 ring-2 ring-white" />
          </button>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white">
            LS
          </div>
        </div>
      </div>
    </header>
  );
}

export function Topbar() {
  const pathname = usePathname();
  const isDetail = pathname.startsWith("/proposals/");
  const title = isDetail ? "Detalhe da proposta" : titles[pathname] ?? "Propostas";
  return <TopbarView title={title} mock={mockRoutes.has(pathname)} />;
}
