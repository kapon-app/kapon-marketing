import { metricUnit, metricValue } from "@/lib/format";
import type { ImpactMetric } from "@/lib/types";

export function ImpactRange({
  metric,
  tone = "primary",
}: {
  metric: ImpactMetric;
  tone?: "primary" | "muted";
}) {
  const max = Math.max(metric.high * 1.45, 1);
  const left = Math.min((metric.low / max) * 100, 82);
  const width = Math.max(((metric.high - metric.low) / max) * 100, 10);
  const unit = metricUnit(metric);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-zinc-500">{metric.label}</span>
        <span className="text-[10px] uppercase tracking-wide text-zinc-400">
          faixa estimada
        </span>
      </div>
      <div
        className={`mt-1 flex items-baseline gap-1.5 tabular-nums ${
          tone === "primary" ? "text-zinc-900" : "text-zinc-700"
        }`}
      >
        <span
          className={`font-semibold tracking-tight ${
            tone === "primary" ? "text-2xl" : "text-lg"
          }`}
        >
          {metricValue(metric, metric.low)}
        </span>
        <span className="text-zinc-400">–</span>
        <span
          className={`font-semibold tracking-tight ${
            tone === "primary" ? "text-2xl" : "text-lg"
          }`}
        >
          {metricValue(metric, metric.high)}
        </span>
        {unit && <span className="text-sm font-medium text-zinc-500">{unit}</span>}
      </div>
      <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
        <div
          className="absolute inset-y-0 rounded-full bg-linear-to-r from-indigo-400 to-violet-500"
          style={{ left: `${left}%`, width: `${width}%` }}
        />
      </div>
    </div>
  );
}
