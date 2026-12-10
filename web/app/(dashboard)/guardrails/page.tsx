"use client";

import { useState } from "react";
import { Check, ShieldAlert, SlidersHorizontal, Wallet } from "lucide-react";
import { policy } from "@/lib/mock-data";

type PolicyState = typeof policy;
type NumericKey =
  | "maxDailyCampaignBrl"
  | "highSeasonDailyBrl"
  | "maxMonthlyBrl"
  | "maxBudgetDeltaPct"
  | "autoApproveBrl"
  | "dualApprovalAboveBrl"
  | "maxCpcBrl"
  | "anomalyCpaMultiplier";

export default function GuardrailsPage() {
  const [form, setForm] = useState<PolicyState>(policy);
  const [saved, setSaved] = useState(false);

  function setNumber(key: NumericKey, value: number) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  function setRequire(key: keyof PolicyState["requireApproval"], value: boolean) {
    setForm((prev) => ({
      ...prev,
      requireApproval: { ...prev.requireApproval, [key]: value },
    }));
    setSaved(false);
  }

  function save() {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Guardrails e políticas
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Limites que a IA não pode ultrapassar na operação de Prado/BA. Alterações
            aqui são auditadas e exigem papel Admin.
          </p>
        </div>
        <button
          type="button"
          onClick={save}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-700"
        >
          {saved ? <Check className="h-3.5 w-3.5" /> : <SlidersHorizontal className="h-3.5 w-3.5" />}
          {saved ? "Políticas salvas" : "Salvar políticas"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-semibold text-zinc-900">Orçamento</h2>
          </div>
          <div className="mt-3 space-y-3">
            <NumberField
              label="Limite diário por campanha"
              prefix="R$"
              value={form.maxDailyCampaignBrl}
              onChange={(v) => setNumber("maxDailyCampaignBrl", v)}
            />
            <NumberField
              label="Teto diário em alta temporada"
              prefix="R$"
              value={form.highSeasonDailyBrl}
              onChange={(v) => setNumber("highSeasonDailyBrl", v)}
            />
            <NumberField
              label="Limite mensal total"
              prefix="R$"
              value={form.maxMonthlyBrl}
              onChange={(v) => setNumber("maxMonthlyBrl", v)}
            />
            <NumberField
              label="Variação máxima de verba por dia"
              suffix="%"
              value={form.maxBudgetDeltaPct}
              onChange={(v) => setNumber("maxBudgetDeltaPct", v)}
            />
            <NumberField
              label="Autoaprovar até"
              prefix="R$"
              suffix="/dia"
              value={form.autoApproveBrl}
              onChange={(v) => setNumber("autoApproveBrl", v)}
            />
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-zinc-900">Aprovação</h2>
          <div className="mt-3 space-y-3">
            <NumberField
              label="Dupla aprovação acima de"
              prefix="R$"
              suffix="/mês"
              value={form.dualApprovalAboveBrl}
              onChange={(v) => setNumber("dualApprovalAboveBrl", v)}
            />
            <div className="space-y-2 border-t border-zinc-100 pt-3">
              <p className="text-[11px] font-medium text-zinc-500">Exigir aprovação humana para:</p>
              <Toggle
                label="Alteração de público"
                checked={form.requireApproval.audience}
                onChange={(v) => setRequire("audience", v)}
              />
              <Toggle
                label="Alteração de geolocalização"
                checked={form.requireApproval.geo}
                onChange={(v) => setRequire("geo", v)}
              />
              <Toggle
                label="Novo criativo"
                checked={form.requireApproval.creative}
                onChange={(v) => setRequire("creative", v)}
              />
              <Toggle
                label="Pausa de anúncio"
                checked={form.requireApproval.pause}
                onChange={(v) => setRequire("pause", v)}
              />
            </div>
            <p className="rounded-lg bg-zinc-50 px-3 py-2 text-[11px] leading-relaxed text-zinc-500">
              Fase 1 opera somente Google Search. Ativar Performance Max ou outro canal
              exige aprovação explícita e nova versão de política.
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-500" />
            <h2 className="text-sm font-semibold text-zinc-900">Segurança</h2>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <NumberField
              label="CPC máximo por palavra-chave"
              prefix="R$"
              value={form.maxCpcBrl}
              onChange={(v) => setNumber("maxCpcBrl", v)}
            />
            <NumberField
              label="Alerta de anomalia de CPA"
              prefix="×"
              suffix="meta"
              value={form.anomalyCpaMultiplier}
              onChange={(v) => setNumber("anomalyCpaMultiplier", v)}
            />
            <div
              className={`rounded-lg border p-3 sm:col-span-2 ${
                form.killSwitch ? "border-rose-300 bg-rose-50" : "border-zinc-200 bg-zinc-50"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-zinc-800">Kill switch global</p>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    Pausa todas as campanhas imediatamente.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.killSwitch}
                  aria-label="Kill switch global"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, killSwitch: !prev.killSwitch }));
                    setSaved(false);
                  }}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    form.killSwitch ? "bg-rose-600" : "bg-zinc-300"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      form.killSwitch ? "translate-x-[22px]" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <p className="text-[11px] text-zinc-400">
        Protótipo: as alterações são locais e não persistem no servidor.
      </p>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  prefix,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  prefix?: string;
  suffix?: string;
}) {
  return (
    <label className="block">
      <span className="text-[11px] font-medium text-zinc-500">{label}</span>
      <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 focus-within:border-indigo-400">
        {prefix && <span className="text-xs text-zinc-400">{prefix}</span>}
        <input
          type="number"
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="w-full bg-transparent text-sm font-medium tabular-nums text-zinc-900 focus:outline-none"
        />
        {suffix && <span className="text-xs text-zinc-400">{suffix}</span>}
      </div>
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-zinc-700">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? "bg-indigo-600" : "bg-zinc-300"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}
