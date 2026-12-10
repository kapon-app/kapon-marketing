import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  AlertTriangle,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Link2,
  Megaphone,
  Music2,
  ShieldCheck,
} from "lucide-react";
import { DisconnectButton } from "@/components/disconnect-button";
import {
  assetIsPubliclyReachable,
  assetPublicBaseUrl,
} from "@/lib/server/assets";
import { tokenKeySource } from "@/lib/server/crypto";
import {
  socialStatus,
  toConnectionSummary,
} from "@/lib/server/social";
import { storageDriver } from "@/lib/server/state-storage";
import { campaignModeLabel, readCampaignOverview } from "@/lib/server/google-ads-read";
import { listSocialConnections } from "@/lib/server/store";

export default function ConnectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ conectado?: string; erro?: string; detalhe?: string }>;
}) {
  return (
    <Suspense fallback={<ConnectionsSkeleton />}>
      <ConnectionsContent searchParams={searchParams} />
    </Suspense>
  );
}

const ERROR_COPY: Record<string, string> = {
  state_mismatch:
    "A sessão de autorização expirou ou o estado não confere. Recomece a conexão.",
  missing_code: "A plataforma não devolveu o código de autorização. Tente de novo.",
  unknown_platform: "Plataforma desconhecida.",
  oauth_failed: "Falha ao concluir o OAuth. Veja os detalhes e tente novamente.",
  access_denied: "Você cancelou a autorização na plataforma.",
  NOT_CONFIGURED:
    "As credenciais do app ainda não foram configuradas no .env.local.",
  NO_IG_BUSINESS_ACCOUNT:
    "Nenhuma Página do Facebook com Instagram profissional vinculada foi encontrada.",
  TIKTOK_AUTH_ERROR: "O TikTok recusou a troca do código por token.",
  META_API_ERROR: "A Meta recusou a chamada de API.",
};

function modeCopy(mode: "manual" | "simulate" | "live") {
  if (mode === "live") {
    return {
      label: "live",
      tone: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      description:
        "Publicação automática habilitada. Itens sem assetUrl público ou conta desconectada bloqueiam a execução.",
    };
  }
  if (mode === "simulate") {
    return {
      label: "simulate",
      tone: "bg-sky-50 text-sky-700 ring-sky-200",
      description:
        "O pacote é montado sem entregar nada. Nenhuma chamada de publicação é feita.",
    };
  }
  return {
    label: "manual",
    tone: "bg-violet-50 text-violet-700 ring-violet-200",
    description:
      "A IA entrega o pacote e você publica no app. O modo live só deve ser ligado com as contas conectadas e as aprovações das plataformas concluídas.",
  };
}

async function ConnectionsContent({
  searchParams,
}: {
  searchParams: Promise<{ conectado?: string; erro?: string; detalhe?: string }>;
}) {
  await connection();

  const params = await searchParams;
  const status = socialStatus();
  const connections = (await listSocialConnections()).map(toConnectionSummary);
  const mode = modeCopy(status.mode);
  const ads = await readCampaignOverview();
  const adsBadge = ads.testAccount
    ? {
        label: "conta de teste",
        tone: "bg-amber-50 text-amber-800 ring-amber-200",
      }
    : ads.error
      ? {
          label: ads.mode === "simulate" ? "não configurado" : "indisponível",
          tone:
            ads.mode === "simulate"
              ? "bg-zinc-100 text-zinc-600 ring-zinc-200"
              : "bg-rose-50 text-rose-700 ring-rose-200",
        }
      : { label: "conta real", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200" };

  const infra = {
    storage: storageDriver(),
    keySource: tokenKeySource(),
    assetBase: assetPublicBaseUrl(),
    assetPublic: assetIsPubliclyReachable(),
  };

  const providers = status.providers.map((provider) => ({
    ...provider,
    connection:
      connections.find(
        (item) => item.platform === provider.platform,
      ) ?? null,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
              Conexões
            </h1>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 ring-1 ring-inset ring-indigo-200">
              OAuth
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${mode.tone}`}
            >
              {mode.label}
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Contas usadas pela IA para publicar e medir. O token fica cifrado no
            servidor; nada é exibido de volta para o navegador.
          </p>
        </div>

        <Link
          href="/conteudo"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
        >
          Ir para o conteúdo
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {params.conectado && (
        <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs leading-relaxed text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          Conta de {params.conectado === "instagram" ? "Instagram" : "TikTok"}{" "}
          conectada. O token já está salvo e cifrado.
        </p>
      )}

      {params.erro && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">
              {ERROR_COPY[params.erro] ?? "Não foi possível concluir a conexão."}
            </p>
            <p className="mt-0.5 text-[11px]">
              código: <span className="font-mono">{params.erro}</span>
              {params.detalhe ? ` · ${params.detalhe}` : ""}
            </p>
          </div>
        </div>
      )}

      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-zinc-900">
              Modo de publicação: {mode.label}
            </p>
            <p className="mt-0.5 max-w-3xl text-xs leading-relaxed text-zinc-500">
              {mode.description}
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              Definido por <code>ORGANIC_PUBLISH_MODE</code> no{" "}
              <code>.env.local</code>.
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {providers.map((provider) => {
          const isInstagram = provider.platform === "instagram";
          const Icon = isInstagram ? Camera : Music2;
          const name = isInstagram ? "Instagram" : "TikTok";
          const connected = provider.connection;

          return (
            <section
              key={provider.platform}
              className="flex flex-col rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    isInstagram
                      ? "bg-fuchsia-50 text-fuchsia-600"
                      : "bg-zinc-900 text-white"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-zinc-900">{name}</p>
                  <p className="text-[11px] text-zinc-500">
                    {isInstagram
                      ? "Instagram profissional + Página do Facebook"
                      : "TikTok Business · Content Posting API"}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${
                    connected
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                      : provider.configured
                        ? "bg-zinc-100 text-zinc-600 ring-zinc-200"
                        : "bg-amber-50 text-amber-700 ring-amber-200"
                  }`}
                >
                  {connected
                    ? "conectado"
                    : provider.configured
                      ? "não conectado"
                      : "sem credenciais"}
                </span>
              </div>

              {connected ? (
                <div className="mt-4 space-y-3">
                  <div>
                    <p className="text-sm font-medium text-zinc-800">
                      @{connected.handle}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {connected.displayName ?? name}
                      {connected.pageName
                        ? ` · Página ${connected.pageName}`
                        : ""}
                    </p>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-lg bg-zinc-50 px-2.5 py-2">
                      <dt className="text-zinc-500">ID externo</dt>
                      <dd className="truncate font-mono text-[10px] text-zinc-700">
                        {connected.externalId}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-zinc-50 px-2.5 py-2">
                      <dt className="text-zinc-500">Token expira</dt>
                      <dd className="text-zinc-700">
                        {formatDate(connected.expiresAt)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap gap-1">
                    {connected.scopes.map((scope) => (
                      <span
                        key={scope}
                        className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] text-indigo-700 ring-1 ring-inset ring-indigo-100"
                      >
                        {scope}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                    <span className="text-[11px] text-zinc-500">
                      conectado em {formatDate(connected.connectedAt)}
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={`/api/connections/${provider.platform}/start`}
                        className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
                      >
                        Reconectar
                      </a>
                      <DisconnectButton
                        platform={provider.platform}
                        label={name}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex flex-1 flex-col">
                  {provider.configured ? (
                    <>
                      <p className="text-xs leading-relaxed text-zinc-500">
                        Autorize a conta para a IA publicar e ler métricas. Você
                        será levado ao login oficial da plataforma.
                      </p>
                      {!isInstagram &&
                      provider.redirectUri.includes("//localhost") ? (
                        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
                          O TikTok não aceita redirect em <code>localhost</code>.
                          Verifique o domínio em <strong>URL properties</strong>{" "}
                          e publique o dashboard em um domínio verificado; depois
                          defina{" "}
                          <code className="font-mono">TIKTOK_OAUTH_REDIRECT_URI</code>.
                        </div>
                      ) : null}
                      <a
                        href={`/api/connections/${provider.platform}/start`}
                        className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-700"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Conectar {name}
                      </a>
                    </>
                  ) : (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
                      Faltam as credenciais do app:{" "}
                      <span className="font-mono">
                        {provider.missing.join(", ")}
                      </span>
                      . Crie o app em{" "}
                      <a
                        href={provider.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold underline decoration-amber-400 underline-offset-2"
                      >
                        {isInstagram
                          ? "developers.facebook.com"
                          : "developers.tiktok.com"}
                      </a>{" "}
                      e preencha o <code>.env.local</code>.
                    </div>
                  )}
                </div>
              )}

              <p className="mt-4 border-t border-zinc-100 pt-3 text-[10px] leading-relaxed text-zinc-400">
                redirect URI:{" "}
                <span className="break-all font-mono">
                  {provider.redirectUri}
                </span>
              </p>
            </section>
          );
        })}
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <Megaphone className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-zinc-900">Google Ads</p>
            <p className="text-[11px] text-zinc-500">Search · leitura e execução de campanhas</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${adsBadge.tone}`}
          >
            {adsBadge.label}
          </span>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
          <div className="rounded-lg bg-zinc-50 px-2.5 py-2">
            <dt className="text-zinc-500">Conta</dt>
            <dd className="text-zinc-700">
              {ads.customerName || "—"} · {ads.customerId}
            </dd>
          </div>
          <div className="rounded-lg bg-zinc-50 px-2.5 py-2">
            <dt className="text-zinc-500">Modo</dt>
            <dd className="text-zinc-700">
              {campaignModeLabel(ads.mode)}
              {ads.customerStatus ? ` · ${ads.customerStatus}` : ""}
            </dd>
          </div>
        </dl>

        {ads.testAccount ? (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
            Conta de teste: não veicula anúncios e não gasta. O Google negou o
            Explorer Access do projeto (ticket 2-1458000042606); a conta de
            produção 133-198-9909 segue bloqueada.
          </div>
        ) : null}

        {ads.error && ads.mode !== "simulate" ? (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] leading-relaxed text-rose-800">
            {ads.error}
          </p>
        ) : null}

        <Link
          href="/campanhas"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:text-zinc-900"
        >
          Ver campanhas
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-sm font-semibold text-zinc-900">
          Antes de ligar o modo live
        </h2>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-zinc-600">
          <li>
            <span className="font-medium text-zinc-800">Meta:</span> conta
            conectada e profissional, vinculada a uma Página. O App Review de{" "}
            <code className="font-mono text-[11px]">
              instagram_content_publish
            </code>{" "}
            só é exigido para contas de terceiros — admin/testador publica em
            modo de desenvolvimento.
          </li>
          <li>
            <span className="font-medium text-zinc-800">TikTok:</span> o app
            precisa passar pela auditoria do Content Posting API e o domínio do
            vídeo precisa estar verificado (PULL_FROM_URL).
          </li>
          <li>
            <span className="font-medium text-zinc-800">Ativos:</span> cada item
            publicado por API precisa de <code>assetUrl</code> público. O envio
            existe no item do calendário; a URL só fica pública com o painel em
            HTTPS (<code>PUBLIC_ASSET_BASE_URL</code>).
          </li>
          <li>
            <span className="font-medium text-zinc-800">Guardrails:</span> a
            execução live passa pelo mesmo version-lock, expiração e auditoria
            da aprovação.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-sm font-semibold text-zinc-900">
          Armazenamento e infraestrutura
        </h2>
        <dl className="mt-3 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
          <div className="rounded-lg bg-zinc-50 px-3 py-2 ring-1 ring-inset ring-zinc-200">
            <dt className="text-zinc-500">Estado da operação</dt>
            <dd className="mt-0.5 font-medium text-zinc-800">
              {infra.storage === "blob"
                ? "Vercel Blob · state/kapon-state.json"
                : "Arquivo local · .data/kapon-state.json"}
            </dd>
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2 ring-1 ring-inset ring-zinc-200">
            <dt className="text-zinc-500">Chave dos tokens</dt>
            <dd className="mt-0.5 font-medium text-zinc-800">
              {infra.keySource === "env"
                ? "TOKEN_ENCRYPTION_KEY (variável)"
                : "Gerada em .data/.token-key"}
            </dd>
          </div>
          <div className="rounded-lg bg-zinc-50 px-3 py-2 ring-1 ring-inset ring-zinc-200 sm:col-span-2">
            <dt className="text-zinc-500">Ativos (imagem/vídeo)</dt>
            <dd className="mt-0.5 flex flex-wrap items-center gap-2">
              <span className="break-all font-mono text-[10px] text-zinc-700">
                {infra.assetBase}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${
                  infra.assetPublic
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    : "bg-amber-50 text-amber-700 ring-amber-200"
                }`}
              >
                {infra.assetPublic ? "público" : "só local"}
              </span>
            </dd>
          </div>
        </dl>
        {!infra.assetPublic ? (
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
            Com a URL só local, Instagram e TikTok não baixam a mídia. Publique o
            painel em HTTPS (Vercel + <code>PUBLIC_ASSET_BASE_URL</code>) para o
            modo live funcionar.
          </p>
        ) : null}
      </section>

      <p className="text-[11px] leading-relaxed text-zinc-400">
        URLs exigidas pelos apps: <Link href="/privacidade">política de privacidade</Link>{" "}
        e <Link href="/termos">termos de uso</Link>.
      </p>
    </div>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function ConnectionsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-48 animate-pulse rounded bg-zinc-100" />
      <div className="h-24 animate-pulse rounded-xl bg-zinc-100" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl bg-zinc-100" />
        <div className="h-64 animate-pulse rounded-xl bg-zinc-100" />
      </div>
    </div>
  );
}
