"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  MessageSquareWarning,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import { brl, isPending } from "@/lib/format";
import type { DecisionAction, ExecutionRecord } from "@/lib/server/types";
import type { Proposal } from "@/lib/types";

type Decision = "approved" | "changes" | "rejected";
type ModalKind = "approve" | "changes" | "reject";

const reasons = [
  { value: "budget", label: "Fora do orçamento" },
  { value: "audience", label: "Público inadequado" },
  { value: "creative", label: "Criativo inadequado" },
  { value: "content", label: "Conteúdo inadequado" },
  { value: "timing", label: "Momento inadequado" },
  { value: "other", label: "Outro motivo" },
];

const modeLabel: Record<ExecutionRecord["mode"], string> = {
  simulate: "Simulação local",
  validate: "Dry-run Google Ads",
  live: "Live Google Ads",
  manual: "Pacote de publicação",
};

const executionStatusLabel: Record<ExecutionRecord["status"], string> = {
  EXECUTED: "Executada",
  DRY_RUN_PASSED: "Dry-run validado",
  FAILED: "Falhou",
};

export function DecisionBar({ proposal }: { proposal: Proposal }) {
  const router = useRouter();
  const [decision, setDecision] = useState<Decision | null>(null);
  const [firstApproval, setFirstApproval] = useState(
    proposal.status === "APPROVING",
  );
  const [statusOverride, setStatusOverride] = useState<Proposal["status"] | null>(
    null,
  );
  const [modal, setModal] = useState<ModalKind | null>(null);
  const [comment, setComment] = useState("");
  const [reason, setReason] = useState("budget");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [execution, setExecution] = useState<ExecutionRecord | null>(null);

  const status = statusOverride ?? proposal.status;
  const pending = isPending(status);
  const locked = !pending || decision !== null;

  async function submit(action: DecisionAction) {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/proposals/${proposal.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          comment: comment.trim() || undefined,
          reason: action === "reject" ? reason : undefined,
          actor: "Luciano",
          version: proposal.version,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            proposal?: Proposal;
            execution?: ExecutionRecord;
            error?: { message?: string };
          }
        | null;

      if (!response.ok) {
        setError(
          data?.error?.message ?? "Não foi possível registrar a decisão.",
        );
        if (response.status === 409 || response.status === 410) {
          router.refresh();
        }
        return;
      }

      if (action === "approve" && data?.proposal?.status === "APPROVING") {
        setFirstApproval(true);
        setStatusOverride("APPROVING");
        setModal(null);
        setNotice(
          "1 de 2 aprovações registradas. Aguardando um segundo aprovador.",
        );
        router.refresh();
        return;
      }

      setDecision(
        action === "approve"
          ? "approved"
          : action === "request-changes"
            ? "changes"
            : "rejected",
      );
      setExecution(data?.execution ?? null);
      setStatusOverride(data?.proposal?.status ?? null);
      setModal(null);
      router.refresh();
    } catch {
      setError("Falha de rede ao registrar a decisão.");
    } finally {
      setBusy(false);
    }
  }

  function handleApprove() {
    if (proposal.requiresDual && !firstApproval) {
      void submit("approve");
      return;
    }
    if (proposal.dailySpendBrl > 100) {
      setModal("approve");
      return;
    }
    void submit("approve");
  }

  function handleChanges() {
    if (!comment.trim()) return;
    void submit("request-changes");
  }

  function handleReject() {
    void submit("reject");
  }

  if (decision) {
    const failed = execution?.status === "FAILED";
    const config = {
      approved: {
        icon: failed ? AlertTriangle : CheckCircle2,
        title: failed ? "Execução falhou" : "Proposta aprovada",
        body: failed
          ? "A aprovação foi registrada, mas a execução falhou. Veja o detalhe abaixo e reexecute após corrigir."
          : execution?.status === "DRY_RUN_PASSED"
            ? "Dry-run validado na Google Ads API. Nada foi publicado; a execução live continua desativada."
            : execution?.mode === "manual"
              ? "Pacote de publicação gerado. Os textos, hashtags e links estão prontos para você publicar; nada foi enviado às plataformas."
              : execution?.mode === "simulate"
                ? "Execução simulada concluída. Nenhum gasto real foi feito e nenhuma chamada foi enviada ao Google Ads."
                : "Execução live concluída na conta Google Ads. A decisão e os IDs externos estão na auditoria.",
        box: failed
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800",
        iconClass: failed ? "text-rose-600" : "text-emerald-600",
      },
      changes: {
        icon: MessageSquareWarning,
        title: "Ajustes solicitados",
        body: "O agente vai revisar a proposta com base no seu comentário e reenviar.",
        box: "border-orange-200 bg-orange-50 text-orange-800",
        iconClass: "text-orange-600",
      },
      rejected: {
        icon: X,
        title: "Proposta rejeitada",
        body: "A proposta foi encerrada. O motivo fica registrado na auditoria.",
        box: "border-zinc-200 bg-zinc-50 text-zinc-700",
        iconClass: "text-zinc-500",
      },
    }[decision];
    const Icon = config.icon;

    return (
      <section className={`rounded-xl border p-4 shadow-sm ${config.box}`}>
        <div className="flex items-center gap-2">
          <Icon className={`h-5 w-5 ${config.iconClass}`} />
          <h2 className="text-sm font-semibold">{config.title}</h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed opacity-80">{config.body}</p>

        {execution && (
          <div className="mt-3 rounded-lg bg-white/70 p-2.5 ring-1 ring-current/10">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium">
              <span className="rounded bg-white/80 px-1.5 py-0.5 ring-1 ring-current/10">
                {modeLabel[execution.mode]}
              </span>
              <span className="rounded bg-white/80 px-1.5 py-0.5 ring-1 ring-current/10">
                {executionStatusLabel[execution.status]}
              </span>
              <span className="font-mono font-normal opacity-60">{execution.id}</span>
            </div>
            <p className="mt-1.5 text-[11px] opacity-75">
              {execution.operations.length} operações ·{" "}
              {execution.checks.filter((check) => check.status === "pass").length}{" "}
              checagens ok
              {execution.checks.some((check) => check.status === "warn") &&
                ` · ${execution.checks.filter((check) => check.status === "warn").length} avisos`}
              {execution.externalIds.length > 0 &&
                ` · ${execution.externalIds.length} IDs externos`}
            </p>
            {execution.error && (
              <p className="mt-1.5 text-[11px] font-medium">{execution.error}</p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setDecision(null);
            setFirstApproval(false);
            setStatusOverride(null);
            setComment("");
            setExecution(null);
            setError(null);
            router.refresh();
          }}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-current/20 bg-white/60 px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reabrir (demo)
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-900">Decisão</h2>
        <span className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">
          {proposal.requiresDual ? "dupla aprovação" : "aprovação simples"}
        </span>
      </div>

      {!pending && (
        <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-[11px] leading-relaxed text-zinc-500">
          Esta proposta não está pendente ({status === "EXPIRED" ? "expirada" : "já decidida"}).
          {status === "EXPIRED" && " Regenere uma nova proposta para continuar."}
        </p>
      )}

      {firstApproval && (
        <p className="mt-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800">
          1 de 2 aprovações registradas. Aguardando um segundo aprovador.
        </p>
      )}

      {notice && (
        <p className="mt-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800">
          {notice}
        </p>
      )}

      {error && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] leading-relaxed text-rose-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}

      <label htmlFor="decision-comment" className="mt-3 block text-[11px] font-medium text-zinc-500">
        Comentário (opcional)
      </label>
      <textarea
        id="decision-comment"
        rows={2}
        value={comment}
        disabled={locked}
        onChange={(event) => setComment(event.target.value)}
        placeholder="Ex.: monitore o CPA de perto"
        className="mt-1 w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-400 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
      />

      <button
        type="button"
        onClick={handleApprove}
        disabled={locked || busy}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ShieldCheck className="h-4 w-4" />
        )}
        {proposal.requiresDual
          ? firstApproval
            ? "Aprovar (2/2)"
            : "Aprovar (1/2)"
          : "Aprovar proposta"}
      </button>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setModal("changes")}
          disabled={locked || busy}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 px-2 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:text-zinc-300"
        >
          <MessageSquareWarning className="h-3.5 w-3.5" />
          Pedir ajustes
        </button>
        <button
          type="button"
          onClick={() => setModal("reject")}
          disabled={locked || busy}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 px-2 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:text-zinc-300"
        >
          <X className="h-3.5 w-3.5" />
          Rejeitar
        </button>
      </div>

      <p className="mt-3 text-center text-[10px] leading-relaxed text-zinc-400">
        Toda decisão é registrada na auditoria com autor, data e versão.
      </p>

      {modal === "approve" && (
        <Modal title="Confirmar aprovação" onClose={() => setModal(null)}>
          {proposal.organic ? (
            <p className="text-xs leading-relaxed text-zinc-600">
              Ao confirmar, a IA gera o <strong>pacote de publicação</strong> de cada
              item do calendário: gancho, legenda, hashtags, CTA, link e ativo. Nada é
              publicado automaticamente nesta fase.
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-zinc-600">
              Ao confirmar, a IA inicia o <strong>dry-run</strong> e depois aplica a
              execução conforme o modo configurado. Gasto previsto:
            </p>
          )}
          <div className="mt-3 flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2.5">
            <span className="text-xs text-zinc-500">
              {proposal.organic ? "Custo de mídia" : "Verba diária"}
            </span>
            <span className="text-sm font-semibold text-zinc-900">
              {proposal.dailySpendBrl > 0 ? `${brl(proposal.dailySpendBrl)}/dia` : "sem gasto"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2.5">
            <span className="text-xs text-zinc-500">Impacto estimado</span>
            <span className="text-xs font-medium text-zinc-800">
              {proposal.impact.primary.label}
            </span>
          </div>
          <p className="mt-2 flex items-center gap-1 text-[10px] text-zinc-400">
            <FlaskConical className="h-3 w-3" />
            {proposal.organic
              ? "O modo padrão é manual: a publicação depende de você."
              : "O modo padrão é simulação; nenhuma escrita real é feita sem GOOGLE_ADS_MODE."}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal(null)}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void submit("approve")}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:bg-zinc-200"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              Confirmar aprovação
            </button>
          </div>
        </Modal>
      )}

      {modal === "changes" && (
        <Modal title="Pedir ajustes" onClose={() => setModal(null)}>
          <p className="text-xs leading-relaxed text-zinc-600">
            Explique o que deve mudar. O agente vai revisar e reenviar a proposta.
          </p>
          <textarea
            rows={3}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Ex.: reduza a verba para R$ 110 e foque em passeios"
            className="mt-2 w-full resize-none rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-400 focus:outline-none"
          />
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal(null)}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleChanges}
              disabled={!comment.trim() || busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Enviar ajustes
            </button>
          </div>
        </Modal>
      )}

      {modal === "reject" && (
        <Modal title="Rejeitar proposta" onClose={() => setModal(null)}>
          <p className="text-xs leading-relaxed text-zinc-600">
            Escolha o motivo. A proposta será encerrada e não será executada.
          </p>
          <label htmlFor="reject-reason" className="mt-2 block text-[11px] font-medium text-zinc-500">
            Motivo
          </label>
          <select
            id="reject-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-indigo-400 focus:outline-none"
          >
            {reasons.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Detalhe o motivo (opcional)"
            className="mt-2 w-full resize-none rounded-lg border border-zinc-200 px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-400 focus:outline-none"
          />
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal(null)}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleReject}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:bg-zinc-200"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Rejeitar proposta
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}
