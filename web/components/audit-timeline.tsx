import type { AuditEntry } from "@/lib/types";

export function AuditTimeline({ entries }: { entries: AuditEntry[] }) {
  return (
    <ol className="relative space-y-4 border-l border-zinc-200 pl-5">
      {entries.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className="relative">
          <span
            className={`absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white ${
              index === entries.length - 1 ? "bg-indigo-500" : "bg-zinc-300"
            }`}
          />
          <p className="text-sm font-medium text-zinc-800">{entry.action}</p>
          <p className="text-[11px] text-zinc-500">
            {entry.actor} · {entry.at}
          </p>
          {entry.detail && (
            <p className="mt-0.5 font-mono text-[11px] text-zinc-400">{entry.detail}</p>
          )}
        </li>
      ))}
    </ol>
  );
}
