import { decryptSecret, encryptSecret } from "./crypto";
import type { OrganicContentItem } from "@/lib/types";
import {
  SocialError,
  type SocialConnection,
  type SocialConnectionSummary,
  type SocialPlatform,
} from "./types";

// O app "Kapon Marketing" publica pela Graph API do Facebook: precisa da Página
// vinculada ao Instagram profissional. Os escopos `instagram_business_*`
// pertencem ao fluxo de Instagram Login (API do Instagram com login unificado)
// e são recusados pelo diálogo do Facebook Login.
const META_SCOPES = [
  "instagram_basic",
  "instagram_content_publish",
  "instagram_manage_insights",
  "pages_show_list",
  "pages_read_engagement",
  "business_management",
];

const TIKTOK_SCOPES = ["user.info.basic", "video.upload", "video.publish"];

const GRAPH_TIMEOUT_MS = 20_000;

export interface SocialProviderStatus {
  platform: SocialPlatform;
  configured: boolean;
  missing: string[];
  redirectUri: string;
  scopes: string[];
  docsUrl: string;
}

export interface SocialStatus {
  mode: "manual" | "simulate" | "live";
  appBaseUrl: string;
  providers: SocialProviderStatus[];
}

export function organicPublishMode(): "manual" | "simulate" | "live" {
  const raw = (process.env.ORGANIC_PUBLISH_MODE ?? "manual").toLowerCase();
  if (raw === "simulate") return "simulate";
  if (raw === "live") return "live";
  return "manual";
}

export function appBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.OAUTH_BASE_URL?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

function metaAppId(): string {
  return process.env.META_APP_ID?.trim() ?? "";
}

function metaAppSecret(): string {
  return process.env.META_APP_SECRET?.trim() ?? "";
}

function tiktokClientKey(): string {
  return process.env.TIKTOK_CLIENT_KEY?.trim() ?? "";
}

function tiktokClientSecret(): string {
  return process.env.TIKTOK_CLIENT_SECRET?.trim() ?? "";
}

export function graphVersion(): string {
  const raw = process.env.META_GRAPH_VERSION?.trim() || "v23.0";
  return raw.startsWith("v") ? raw : `v${raw}`;
}

export function metaRedirectUri(): string {
  return (
    process.env.META_OAUTH_REDIRECT_URI?.trim() ||
    `${appBaseUrl()}/api/connections/instagram/callback`
  );
}

export function tiktokRedirectUri(): string {
  return (
    process.env.TIKTOK_OAUTH_REDIRECT_URI?.trim() ||
    `${appBaseUrl()}/api/connections/tiktok/callback`
  );
}

export function socialStatus(): SocialStatus {
  const metaMissing = [
    !metaAppId() ? "META_APP_ID" : null,
    !metaAppSecret() ? "META_APP_SECRET" : null,
  ].filter((value): value is string => Boolean(value));

  const tiktokMissing = [
    !tiktokClientKey() ? "TIKTOK_CLIENT_KEY" : null,
    !tiktokClientSecret() ? "TIKTOK_CLIENT_SECRET" : null,
  ].filter((value): value is string => Boolean(value));

  return {
    mode: organicPublishMode(),
    appBaseUrl: appBaseUrl(),
    providers: [
      {
        platform: "instagram",
        configured: metaMissing.length === 0,
        missing: metaMissing,
        redirectUri: metaRedirectUri(),
        scopes: META_SCOPES,
        docsUrl: "https://developers.facebook.com/apps/",
      },
      {
        platform: "tiktok",
        configured: tiktokMissing.length === 0,
        missing: tiktokMissing,
        redirectUri: tiktokRedirectUri(),
        scopes: TIKTOK_SCOPES,
        docsUrl: "https://developers.tiktok.com/apps/",
      },
    ],
  };
}

export function buildMetaAuthorizeUrl(state: string): string {
  if (!metaAppId() || !metaAppSecret()) {
    throw new SocialError(
      "NOT_CONFIGURED",
      503,
      "Meta não configurada. Defina META_APP_ID e META_APP_SECRET.",
    );
  }

  const params = new URLSearchParams({
    client_id: metaAppId(),
    redirect_uri: metaRedirectUri(),
    state,
    response_type: "code",
    scope: META_SCOPES.join(","),
  });
  return `https://www.facebook.com/${graphVersion()}/dialog/oauth?${params}`;
}

export function buildTikTokAuthorizeUrl(state: string): string {
  if (!tiktokClientKey() || !tiktokClientSecret()) {
    throw new SocialError(
      "NOT_CONFIGURED",
      503,
      "TikTok não configurado. Defina TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET.",
    );
  }

  const params = new URLSearchParams({
    client_key: tiktokClientKey(),
    redirect_uri: tiktokRedirectUri(),
    state,
    response_type: "code",
    scope: TIKTOK_SCOPES.join(","),
  });
  return `https://www.tiktok.com/v2/auth/authorize/?${params}`;
}

interface GraphErrorBody {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

async function graphFetch<T>(
  pathname: string,
  init?: RequestInit,
): Promise<T> {
  const url = pathname.startsWith("http")
    ? pathname
    : `https://graph.facebook.com/${graphVersion()}${pathname}`;

  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    cache: "no-store",
  });

  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // Mantém o texto bruto no erro abaixo.
  }

  if (!response.ok) {
    const message =
      (body as GraphErrorBody | null)?.error?.message ||
      `Graph API respondeu ${response.status}.`;
    throw new SocialError(
      "META_API_ERROR",
      response.status,
      message,
      body ?? text,
    );
  }

  return body as T;
}

async function exchangeMetaCode(code: string): Promise<{
  token: string;
  expiresAt: string;
}> {
  const shortLived = await graphFetch<{ access_token: string; expires_in?: number }>(
    `/oauth/access_token?${new URLSearchParams({
      client_id: metaAppId(),
      client_secret: metaAppSecret(),
      redirect_uri: metaRedirectUri(),
      code,
    })}`,
  );

  const longLived = await graphFetch<{
    access_token?: string;
    expires_in?: number;
  }>(
    `/oauth/access_token?${new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: metaAppId(),
      client_secret: metaAppSecret(),
      fb_exchange_token: shortLived.access_token,
    })}`,
  );

  const token = longLived.access_token ?? shortLived.access_token;
  const expiresIn = longLived.expires_in ?? shortLived.expires_in ?? 60 * 24 * 3600;

  return {
    token,
    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
  };
}

interface MetaPage {
  id: string;
  name: string;
  access_token?: string;
  instagram_business_account?: {
    id: string;
    username?: string;
    name?: string;
  };
}

/**
 * Conecta o Instagram profissional: troca o code por token de longa duração,
 * encontra a Página do Facebook com conta IG vinculada e guarda o token da
 * Página, que é o exigido pelo Content Publishing.
 */
export async function connectMeta(code: string): Promise<SocialConnection> {
  const { token, expiresAt } = await exchangeMetaCode(code);

  const pages = await graphFetch<{ data?: MetaPage[] }>(
    `/me/accounts?${new URLSearchParams({
      fields:
        "id,name,access_token,instagram_business_account{id,username,name}",
      access_token: token,
    })}`,
  );

  const page = (pages.data ?? []).find(
    (item) => Boolean(item.instagram_business_account?.id) && Boolean(item.access_token),
  );

  if (!page?.instagram_business_account) {
    throw new SocialError(
      "NO_IG_BUSINESS_ACCOUNT",
      409,
      "Nenhuma Página do Facebook com conta profissional do Instagram vinculada foi encontrada. Conecte o Instagram à Página e tente de novo.",
    );
  }

  const instagram = page.instagram_business_account;
  const handle = instagram.username?.trim() || instagram.name?.trim() || instagram.id;

  return {
    platform: "instagram",
    externalId: instagram.id,
    handle,
    displayName: instagram.name?.trim() || page.name,
    scopes: META_SCOPES,
    tokenCipher: encryptSecret(page.access_token ?? token),
    connectedAt: new Date().toISOString(),
    expiresAt,
    pageId: page.id,
    pageName: page.name,
  };
}

interface TikTokTokenResponse {
  access_token?: string;
  expires_in?: number;
  open_id?: string;
  refresh_token?: string;
  refresh_expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
  log_id?: string;
}

interface TikTokUserInfo {
  data?: {
    user?: {
      open_id?: string;
      display_name?: string;
      username?: string;
      avatar_url?: string;
    };
  };
  error?: { code?: string; message?: string; log_id?: string };
}

/** Conecta o TikTok Business pelo authorization code flow (v2). */
export async function connectTikTok(code: string): Promise<SocialConnection> {
  const response = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: tiktokClientKey(),
      client_secret: tiktokClientSecret(),
      code,
      grant_type: "authorization_code",
      redirect_uri: tiktokRedirectUri(),
    }),
    signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    cache: "no-store",
  });

  const body = (await response.json().catch(() => null)) as TikTokTokenResponse | null;

  if (!response.ok || !body?.access_token || !body.open_id) {
    const providerError =
      typeof body?.error === "string" ? body.error.trim() : "";
    throw new SocialError(
      "TIKTOK_AUTH_ERROR",
      response.status || 502,
      body?.error_description?.trim() ||
        providerError ||
        "Falha ao trocar o código do TikTok por token.",
      body,
    );
  }

  const userResponse = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username,avatar_url",
    {
      headers: { Authorization: `Bearer ${body.access_token}` },
      signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
      cache: "no-store",
    },
  );
  const userBody = (await userResponse.json().catch(() => null)) as
    | TikTokUserInfo
    | null;
  const user = userBody?.data?.user;

  return {
    platform: "tiktok",
    externalId: body.open_id,
    handle: user?.username?.trim() || user?.display_name?.trim() || body.open_id,
    displayName: user?.display_name?.trim(),
    scopes: body.scope ? body.scope.split(",") : TIKTOK_SCOPES,
    tokenCipher: encryptSecret(body.access_token),
    refreshCipher: body.refresh_token ? encryptSecret(body.refresh_token) : undefined,
    connectedAt: new Date().toISOString(),
    expiresAt: new Date(
      Date.now() + (body.expires_in ?? 86_400) * 1000,
    ).toISOString(),
  };
}

export function toConnectionSummary(
  connection: SocialConnection,
): SocialConnectionSummary {
  return {
    platform: connection.platform,
    externalId: connection.externalId,
    handle: connection.handle,
    displayName: connection.displayName,
    scopes: connection.scopes,
    connectedAt: connection.connectedAt,
    expiresAt: connection.expiresAt,
    status:
      new Date(connection.expiresAt).getTime() > Date.now()
        ? "connected"
        : "expired",
    pageId: connection.pageId,
    pageName: connection.pageName,
  };
}

export interface PublishResult {
  externalId: string;
  url?: string;
}

function buildCaption(item: OrganicContentItem): string {
  const hashtags = item.hashtags
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
    .join(" ");
  return [item.caption.trim(), hashtags, item.cta.trim(), item.link.trim()]
    .filter(Boolean)
    .join("\n\n");
}

function isVideoItem(item: OrganicContentItem): boolean {
  return item.format === "reels" || item.format === "video";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Publica um item no Instagram via Graph API (Content Publishing).
 * Requer `assetUrl` público (o Instagram baixa a mídia pela URL) e token da
 * Página com `instagram_content_publish` aprovado no App Review.
 */
export async function publishInstagramItem(
  connection: SocialConnection,
  item: OrganicContentItem,
): Promise<PublishResult> {
  if (!item.assetUrl) {
    throw new SocialError(
      "ASSET_URL_MISSING",
      400,
      `Item ${item.id} sem assetUrl público; a API do Instagram baixa a mídia por URL.`,
    );
  }

  const token = decryptSecret(connection.tokenCipher);
  const fields: Record<string, string> = {
    access_token: token,
    caption: buildCaption(item),
  };

  if (isVideoItem(item)) {
    fields.video_url = item.assetUrl;
    fields.media_type = "REELS";
  } else if (item.format === "stories") {
    fields.image_url = item.assetUrl;
    fields.media_type = "STORIES";
  } else {
    fields.image_url = item.assetUrl;
  }

  const container = await graphFetch<{ id: string }>(
    `/${connection.externalId}/media`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields),
    },
  );

  // Vídeo/Reels exige aguardar o processamento do container.
  if (isVideoItem(item)) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const status = await graphFetch<{
        status_code?: string;
        status?: string;
      }>(
        `/${container.id}?${new URLSearchParams({
          fields: "status_code,status",
          access_token: token,
        })}`,
      );

      if (status.status_code === "FINISHED" || status.status_code === "PUBLISHED") {
        break;
      }
      if (status.status_code === "ERROR") {
        throw new SocialError(
          "IG_CONTAINER_ERROR",
          502,
          status.status?.trim() || "O Instagram rejeitou a mídia do item.",
        );
      }
      await sleep(3_000);
    }
  }

  const published = await graphFetch<{ id: string }>(
    `/${connection.externalId}/media_publish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        creation_id: container.id,
        access_token: token,
      }),
    },
  );

  let url: string | undefined;
  try {
    const media = await graphFetch<{ permalink?: string }>(
      `/${published.id}?${new URLSearchParams({
        fields: "permalink",
        access_token: token,
      })}`,
    );
    url = media.permalink;
  } catch {
    // O post existe; o permalink é apenas conveniência.
  }

  return { externalId: `ig:${published.id}`, url };
}

interface TikTokPublishInit {
  data?: { publish_id?: string };
  error?: { code?: string; message?: string; log_id?: string };
}

interface TikTokPublishStatus {
  data?: { status?: string; fail_reason?: string };
  error?: { code?: string; message?: string; log_id?: string };
}

/**
 * Publica um vídeo no TikTok por PULL_FROM_URL. Exige que o domínio do
 * `assetUrl` esteja verificado no app do TikTok e o Content Posting API
 * auditado. `TIKTOK_PRIVACY_LEVEL` controla a privacidade (padrão SELF_ONLY).
 */
export async function publishTikTokItem(
  connection: SocialConnection,
  item: OrganicContentItem,
): Promise<PublishResult> {
  if (!item.assetUrl) {
    throw new SocialError(
      "ASSET_URL_MISSING",
      400,
      `Item ${item.id} sem assetUrl público; o TikTok baixa o vídeo por URL.`,
    );
  }

  if (!isVideoItem(item)) {
    throw new SocialError(
      "UNSUPPORTED_FORMAT",
      400,
      `O TikTok aceita vídeo neste adaptador; o item ${item.id} é ${item.format}.`,
    );
  }

  const token = decryptSecret(connection.tokenCipher);
  const privacy =
    process.env.TIKTOK_PRIVACY_LEVEL?.trim() || "SELF_ONLY";

  const initResponse = await fetch(
    "https://open.tiktokapis.com/v2/post/publish/video/init/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        post_info: {
          title: buildCaption(item).slice(0, 2_200),
          privacy_level: privacy,
          disable_comment: false,
          disable_duet: false,
          disable_stitch: false,
        },
        source_info: {
          source: "PULL_FROM_URL",
          video_url: item.assetUrl,
        },
      }),
      signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
      cache: "no-store",
    },
  );

  const initBody = (await initResponse.json().catch(() => null)) as
    | TikTokPublishInit
    | null;
  const publishId = initBody?.data?.publish_id;

  if (!initResponse.ok || !publishId) {
    throw new SocialError(
      "TIKTOK_PUBLISH_ERROR",
      initResponse.status || 502,
      initBody?.error?.message?.trim() ||
        "O TikTok recusou a inicialização da publicação.",
      initBody,
    );
  }

  for (let attempt = 0; attempt < 20; attempt += 1) {
    await sleep(3_000);
    const statusResponse = await fetch(
      "https://open.tiktokapis.com/v2/post/publish/status/fetch/",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ publish_id: publishId }),
        signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
        cache: "no-store",
      },
    );
    const statusBody = (await statusResponse.json().catch(() => null)) as
      | TikTokPublishStatus
      | null;
    const status = statusBody?.data?.status;

    if (status === "PUBLISH_COMPLETE") {
      return { externalId: `tiktok:${publishId}` };
    }
    if (status === "FAILED") {
      throw new SocialError(
        "TIKTOK_PUBLISH_FAILED",
        502,
        statusBody?.data?.fail_reason?.trim() ||
          "O TikTok marcou a publicação como falha.",
      );
    }
  }

  // A publicação foi aceita e segue em processamento no TikTok.
  return { externalId: `tiktok:${publishId}` };
}

export async function publishOrganicItem(
  connection: SocialConnection,
  item: OrganicContentItem,
): Promise<PublishResult> {
  return connection.platform === "instagram"
    ? publishInstagramItem(connection, item)
    : publishTikTokItem(connection, item);
}
