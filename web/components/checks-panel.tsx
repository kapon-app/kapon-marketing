import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { CheckItem } from "@/lib/types";

const config = {
  pass: {
    icon: CheckCircle2,
    iconClass: "text-emerald-500",
    label: "ok",
    labelClass: "text-emerald-600",
    box: "border-zinc-200",
  },
  warn: {
    icon: AlertTriangle,
    iconClass: "text-amber-500",
    label: "atenção",
    labelClass: "text-amber-700",
    box: "border-amber-200 bg-amber-50/40",
  },
  fail: {
    icon: XCircle,
    iconClass: "text-rose-500",
    label: "falha",
    labelClass: "text-rose-700",
    box: "border-rose-200 bg-rose-50/40",
  },
} as const;

export function ChecksPanel({ checks }: { checks: CheckItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {checks.map((check) => {
        const c = config[check.status];
        const Icon = c.icon;
        return (
          <div
            key={check.key}
            className={`rounded-lg border bg-white px-3 py-2.5 ${c.box}`}
          >
            <div className="flex items-center gap-2">
              <Icon className={`h-4 w-4 shrink-0 ${c.iconClass}`} />
              <span className="text-xs font-medium text-zinc-800">{check.label}</span>
              <span className={`ml-auto text-[10px] font-semibold uppercase tracking-wide ${c.labelClass}`}>
                {c.label}
              </span>
            </div>
            {check.detail && (
              <p className="mt-1 pl-6 text-[11px] leading-relaxed text-zinc-500">
                {check.detail}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
