import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100">
        <SearchX className="h-5 w-5 text-zinc-400" />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-zinc-900">Proposta não encontrada</h1>
      <p className="mt-1 max-w-sm text-sm text-zinc-500">
        O link pode estar incorreto ou a proposta foi removida.
      </p>
      <Link
        href="/"
        className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Voltar para propostas
      </Link>
    </div>
  );
}
