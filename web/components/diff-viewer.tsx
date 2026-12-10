import { ArrowRight } from "lucide-react";
import { pct } from "@/lib/format";
import type { DiffGroup, DiffOp } from "@/lib/types";

const opConfig: Record<
  DiffOp,
  { sign: string; label: string; badge: string; header: string }
> = {
  create: {
    sign: "+",
    label: "criar",
    badge: "bg-emerald-100 text-emerald-700",
    header: "bg-emerald-50/60",
  },
  update: {
    sign: "~",
    label: "alterar",
    badge: "bg-amber-100 text-amber-800",
    header: "bg-amber-50/60",
  },
  delete: {
    sign: "−",
    label: "remover",
    badge: "bg-rose-100 text-rose-700",
    header: "bg-rose-50/60",
  },
};

export function DiffViewer({ groups }: { groups: DiffGroup[] }) {
  return (
    <div className="space-y-3">
      {groups.map((group, index) => {
        const op = opConfig[group.op];
        return (
          <div
            key={`${group.entity}-${group.name}-${index}`}
            className="overflow-hidden rounded-lg border border-zinc-200 bg-white"
          >
            <div className={`flex flex-wrap items-center gap-2 border-b border-zinc-200 px-3 py-2 ${op.header}`}>
              <span
                className={`flex h-5 w-5 items-center justify-center rounded text-xs font-bold ${op.badge}`}
                aria-hidden
              >
                {op.sign}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                {op.label} {group.entity}
              </span>
              <span className="min-w-0 truncate text-sm font-medium text-zinc-900">
                {group.name}
              </span>
            </div>

            {group.note && (
              <p className="border-b border-zinc-100 bg-zinc-50 px-3 py-1.5 text-[11px] text-zinc-500">
                {group.note}
              </p>
            )}

            <div className="divide-y divide-zinc-100 px-3">
              {group.fields.map((field) => (
                <div
                  key={field.label}
                  className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <span className="flex items-center gap-2 text-xs text-zinc-500">
                    {field.label}
                    {field.sensitive && (
                      <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-800">
                        sensível
                      </span>
                    )}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {field.from != null && (
                      <>
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-500 line-through decoration-zinc-400">
                          {field.from}
                        </span>
                        <ArrowRight className="h-3 w-3 text-zinc-300" />
                      </>
                    )}
                    <span
                      className={`rounded px-1.5 py-0.5 font-medium ${
                        group.op === "delete"
                          ? "bg-rose-50 text-rose-700"
                          : group.op === "update"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-indigo-50 text-indigo-700"
                      }`}
                    >
                      {field.to}
                    </span>
                    {typeof field.deltaPct === "number" && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        {pct(field.deltaPct)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
