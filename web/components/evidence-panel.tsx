import { LineChart } from "lucide-react";
import type { EvidenceItem } from "@/lib/types";

export function EvidencePanel({ items }: { items: EvidenceItem[] }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white">
      <ul className="divide-y divide-zinc-100">
        {items.map((item) => (
          <li key={item.label} className="flex items-start gap-3 px-3 py-2.5">
            <LineChart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
            <span className="text-xs text-zinc-500">{item.label}</span>
            <span className="ml-auto text-right text-xs font-medium text-zinc-800">
              {item.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
