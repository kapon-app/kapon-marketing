import type { ReactNode } from "react";
import Link from "next/link";

export function LegalShell({
  title,
  updatedAt,
  children,
}: {
  title: string;
  updatedAt: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-6 sm:py-14">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-5">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f21f24] text-sm font-bold text-white">
            K
          </span>
          <span className="text-sm font-semibold text-zinc-900">
            Kapon Marketing
          </span>
        </Link>
        <nav className="flex items-center gap-4 text-xs font-medium text-zinc-500">
          <Link href="/termos" className="hover:text-zinc-900">
            Termos de uso
          </Link>
          <Link href="/privacidade" className="hover:text-zinc-900">
            Privacidade
          </Link>
        </nav>
      </header>

      <main className="pt-8">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          {title}
        </h1>
        <p className="mt-1 text-xs text-zinc-500">
          Última atualização: {updatedAt}
        </p>
        <div className="mt-6 space-y-5 text-sm leading-relaxed text-zinc-600 [&_h2]:mt-8 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:text-zinc-900 [&_li]:ml-4 [&_li]:list-disc [&_ul]:space-y-1.5">
          {children}
        </div>
      </main>

      <footer className="mt-12 border-t border-zinc-200 pt-5 text-xs text-zinc-500">
        Kapon · Prado/BA · contato em{" "}
        <a
          href="mailto:contatokapon@gmail.com"
          className="font-medium text-zinc-700 underline underline-offset-2"
        >
          contactokapon@gmail.com
        </a>
      </footer>
    </div>
  );
}
