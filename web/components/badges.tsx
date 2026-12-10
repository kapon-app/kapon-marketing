import { AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  channelClasses,
  channelLabel,
  statusClasses,
  statusLabel,
  typeLabel,
  isPending,
} from "@/lib/format";
import type { Channel, ProposalStatus, ProposalType } from "@/lib/types";

export function ChannelBadge({ channel }: { channel: Channel }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${channelClasses[channel]}`}
    >
      {channelLabel[channel]}
    </span>
  );
}

export function TypeBadge({ type }: { type: ProposalType }) {
  return (
    <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 ring-1 ring-inset ring-zinc-200">
      {typeLabel[type]}
    </span>
  );
}

export function StatusBadge({ status }: { status: ProposalStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${statusClasses[status]}`}
    >
      {isPending(status) && (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
      )}
      {statusLabel[status]}
    </span>
  );
}

export function WarningsBadge({ count }: { count: number }) {
  if (count === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
        <CheckCircle2 className="h-3.5 w-3.5" />
        sem avisos
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
      <AlertTriangle className="h-3.5 w-3.5" />
      {count} {count === 1 ? "aviso" : "avisos"}
    </span>
  );
}
