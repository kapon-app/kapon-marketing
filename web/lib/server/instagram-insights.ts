import { decryptSecret } from "./crypto";
import { graphVersion } from "./social";
import { getSocialConnection, listPublications } from "./store";

const GRAPH_TIMEOUT_MS = 20_000;
const WINDOW_DAYS = 7;
const MEDIA_LIMIT = 8;

export interface InstagramAccount {
  id: string;
  username: string;
  name?: string;
  followers: number;
  mediaCount: number;
}

export interface InstagramMediaRow {
  id: string;
  caption: string;
  /** Reels, Stories, Carrossel, Feed ou Vídeo. */
  format: string;
  timestamp: string;
  permalink?: string;
  likeCount: number;
  commentsCount: number;
  reach: number | null;
  saved: number | null;
  shares: number | null;
  interactions: number | null;
  /** Motivo devolvido pela Meta quando os insights daquele item falham. */
  insightsError?: string;
  publication?: { proposalId: string; itemId: string };
}

interface MediaItem {
  id?: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  permalink?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
}

interface MediaResponse {
  data?: MediaItem[];
}

export interface InstagramReport {
  connected: boolean;
  account: InstagramAccount | null;
  windowDays: number;
  since: string;
  until: string;
  fetchedAt: string;
  reach: number | null;
  profileViews: number | null;
  websiteClicks: number | null;
  interactions: number | null;
  media: InstagramMediaRow[];
  stories: InstagramMediaRow[];
  error?: string;
}

interface GraphErrorShape {
  error?: { message?: unknown; code?: unknown; error_subcode?: unknown };
}

export class InstagramApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly subcode: string,
  ) {
    super(message);
    this.name = "InstagramApiError";
  }
}

async function graphGet<T>(
  path: string,
  params: Record<string, string>,
  token: string,
): Promise<T> {
  const url = new URL(`https://graph.facebook.com/${graphVersion()}${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set("access_token", token);

  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
  });
  const payload = (await response.json().catch(() => null)) as
    | (GraphErrorShape & Record<string, unknown>)
    | null;

  if (!response.ok) {
    const message =
      typeof payload?.error?.message === "string"
        ? payload.error.message
        : `Graph API ${response.status}`;
    throw new InstagramApiError(
      message,
      String(payload?.error?.code ?? response.status),
      String(payload?.error?.error_subcode ?? ""),
    );
  }

  return payload as T;
}

interface InsightPayload {
  data?: Array<{
    name?: string;
    total_value?: { value?: number };
    values?: Array<{ value?: number }>;
  }>;
}

function sumInsight(payload: InsightPayload | null): number | null {
  const datum = payload?.data?.[0];
  if (!datum) return null;

  const total = datum.total_value?.value;
  if (typeof total === "number") return total;

  if (Array.isArray(datum.values)) {
    const numbers = datum.values
      .map((entry) => entry.value)
      .filter((value): value is number => typeof value === "number");
    if (numbers.length > 0) {
      return numbers.reduce((acc, value) => acc + value, 0);
    }
  }

  return null;
}

/** Cada métrica é buscada isoladamente: uma indisponível não derruba o resto. */
async function accountMetric(
  token: string,
  igId: string,
  metric: string,
  since: number,
  until: number,
): Promise<number | null> {
  const base = {
    metric,
    period: "day",
    since: String(since),
    until: String(until),
  };

  try {
    const total = await graphGet<InsightPayload>(
      `/${igId}/insights`,
      { ...base, metric_type: "total_value" },
      token,
    );
    const value = sumInsight(total);
    if (value !== null) return value;
  } catch {
    // métrica sem suporte a total_value: cai para a soma diária
  }

  try {
    const daily = await graphGet<InsightPayload>(`/${igId}/insights`, base, token);
    return sumInsight(daily);
  } catch (error) {
    console.warn(
      `[instagram-insights] métrica ${metric} indisponível:`,
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

type MediaInsightFields = Pick<
  InstagramMediaRow,
  "reach" | "saved" | "shares" | "interactions"
> & { insightsError?: string };

const EMPTY_INSIGHTS: MediaInsightFields = {
  reach: null,
  saved: null,
  shares: null,
  interactions: null,
};

const INSIGHT_KEYS = {
  reach: "reach",
  saved: "saved",
  shares: "shares",
  total_interactions: "interactions",
} as const;

function collectInsights(payload: InsightPayload): MediaInsightFields {
  const byName = new Map(
    (payload.data ?? []).map((datum) => [
      datum.name ?? "",
      sumInsight({ data: [datum] }),
    ]),
  );
  const read = (metric: keyof typeof INSIGHT_KEYS) =>
    byName.get(metric) ?? null;

  return {
    reach: read("reach"),
    saved: read("saved"),
    shares: read("shares"),
    interactions: read("total_interactions"),
  };
}

/**
 * Insights de uma publicação. A Meta recusa o lote inteiro quando um único
 * metric não serve para aquele tipo de mídia, então o fallback busca métrica
 * por métrica — assim um campo indisponível não apaga os demais.
 */
async function mediaMetrics(
  token: string,
  mediaId: string,
  isStory: boolean,
): Promise<MediaInsightFields> {
  const metricList = (
    isStory
      ? ["reach", "shares", "total_interactions"]
      : ["reach", "saved", "shares", "total_interactions"]
  ) as Array<keyof typeof INSIGHT_KEYS>;

  try {
    const payload = await graphGet<InsightPayload>(
      `/${mediaId}/insights`,
      { metric: metricList.join(",") },
      token,
    );
    return collectInsights(payload);
  } catch {
    // segue para a leitura individual
  }

  const results = await Promise.all(
    metricList.map(async (metric) => {
      try {
        const payload = await graphGet<InsightPayload>(
          `/${mediaId}/insights`,
          { metric },
          token,
        );
        return { metric, value: collectInsights(payload)[INSIGHT_KEYS[metric]] };
      } catch (error) {
        return {
          metric,
          value: null,
          error: error instanceof Error ? error.message : "falha",
        };
      }
    }),
  );

  const merged: MediaInsightFields = { ...EMPTY_INSIGHTS };
  let firstError: string | undefined;

  for (const result of results) {
    merged[INSIGHT_KEYS[result.metric]] = result.value ?? null;
    if (!firstError && "error" in result) firstError = result.error;
  }

  return firstError
    ? { ...merged, insightsError: friendlyMediaError(firstError) }
    : merged;
}

function mediaFormat(
  mediaType: string | undefined,
  productType: string | undefined,
): string {
  if (productType === "REELS") return "Reels";
  if (productType === "STORY") return "Stories";
  if (mediaType === "CAROUSEL_ALBUM") return "Carrossel";
  if (mediaType === "VIDEO") return "Vídeo";
  if (mediaType === "IMAGE") return "Feed";
  return mediaType ?? "Post";
}

function normalizeUrl(value: string | undefined): string {
  if (!value) return "";
  return value.split("?")[0].replace(/\/+$/, "").toLowerCase();
}

function friendlyError(error: InstagramApiError): string {
  if (error.code === "190") {
    return "O token da Meta expirou ou foi revogado. Reconecte o Instagram em Conexões.";
  }
  if (error.code === "4" || error.code === "17" || error.code === "32") {
    return "Limite de chamadas da Meta atingido agora. Tente de novo em alguns minutos.";
  }
  if (error.code === "10" || error.code === "200") {
    return "Faltam permissões na conta (instagram_basic / pages_read_engagement). Reconecte o Instagram.";
  }
  return `A Meta recusou a leitura: ${error.message}`;
}

/** Erros de mídia que não são falha nossa: a Meta só mede depois de audiência. */
function friendlyMediaError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("not enough viewers")) {
    return "A Meta só libera insights depois que a publicação tem visualizações.";
  }
  if (lower.includes("does not have permission")) {
    return "O token atual não tem permissão de insights. Reconecte o Instagram.";
  }
  if (lower.includes("unsupported")) {
    return "Este formato não expõe esse conjunto de métricas na Graph API.";
  }
  return message;
}

/**
 * Lê a conta do Instagram conectada via Graph API (somente leitura).
 *
 * - perfil: seguidores e total de posts;
 * - insights da conta nos últimos 7 dias;
 * - últimas 8 publicações com curtidas, comentários e insights de mídia;
 * - vínculo com as publicações registradas pelo copiloto (proposta/item).
 */
export async function readInstagramReport(): Promise<InstagramReport> {
  const now = new Date();
  const untilDate = now;
  const sinceDate = new Date(now.getTime() - WINDOW_DAYS * 86_400_000);
  const base: InstagramReport = {
    connected: false,
    account: null,
    windowDays: WINDOW_DAYS,
    since: sinceDate.toISOString(),
    until: untilDate.toISOString(),
    fetchedAt: now.toISOString(),
    reach: null,
    profileViews: null,
    websiteClicks: null,
    interactions: null,
    media: [],
    stories: [],
  };

  const connection = await getSocialConnection("instagram");
  if (!connection) {
    return {
      ...base,
      error: "Nenhuma conta do Instagram conectada. Conecte em Conexões para ler as métricas.",
    };
  }

  let token: string;
  try {
    token = decryptSecret(connection.tokenCipher);
  } catch {
    return {
      ...base,
      error:
        "Não foi possível decifrar o token salvo. Reconecte o Instagram em Conexões.",
    };
  }

  const since = Math.floor(sinceDate.getTime() / 1000);
  const until = Math.floor(untilDate.getTime() / 1000);

  try {
    const profile = await graphGet<{
      id?: string;
      username?: string;
      name?: string;
      followers_count?: number;
      media_count?: number;
    }>(
      `/${connection.externalId}`,
      { fields: "id,username,name,followers_count,media_count" },
      token,
    );

    const [
      reach,
      profileViews,
      websiteClicks,
      interactions,
      mediaResponse,
      storiesResponse,
    ] = await Promise.all([
      accountMetric(token, connection.externalId, "reach", since, until),
      accountMetric(token, connection.externalId, "profile_views", since, until),
      accountMetric(token, connection.externalId, "website_clicks", since, until),
      accountMetric(token, connection.externalId, "total_interactions", since, until),
      graphGet<MediaResponse>(
        `/${connection.externalId}/media`,
        {
          fields:
            "id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count",
          limit: String(MEDIA_LIMIT),
        },
        token,
      ),
      graphGet<MediaResponse>(
        `/${connection.externalId}/stories`,
        {
          fields:
            "id,caption,media_type,media_product_type,permalink,timestamp",
          limit: String(MEDIA_LIMIT),
        },
        token,
      ).catch(() => ({ data: [] })),
    ]);

    const publications = await listPublications();
    const byUrl = new Map(
      publications.map((publication) => [
        normalizeUrl(publication.postUrl),
        publication,
      ]),
    );

    const toRow = async (item: MediaItem): Promise<InstagramMediaRow> => {
      const id = item.id ?? "";
      const format = mediaFormat(item.media_type, item.media_product_type);
      const insights = id
        ? await mediaMetrics(token, id, format === "Stories")
        : EMPTY_INSIGHTS;
      const publication = byUrl.get(normalizeUrl(item.permalink));

      return {
        id,
        caption: item.caption ?? "",
        format,
        timestamp: item.timestamp ?? "",
        permalink: item.permalink,
        likeCount: item.like_count ?? 0,
        commentsCount: item.comments_count ?? 0,
        ...insights,
        publication: publication
          ? {
              proposalId: publication.proposalId,
              itemId: publication.itemId,
            }
          : undefined,
      };
    };

    const [media, stories] = await Promise.all([
      Promise.all((mediaResponse.data ?? []).map(toRow)),
      Promise.all((storiesResponse.data ?? []).map(toRow)),
    ]);

    return {
      ...base,
      connected: true,
      account: {
        id: profile.id ?? connection.externalId,
        username: profile.username ?? connection.handle,
        name: profile.name,
        followers: profile.followers_count ?? 0,
        mediaCount: profile.media_count ?? 0,
      },
      reach,
      profileViews,
      websiteClicks,
      interactions,
      media,
      stories,
    };
  } catch (error) {
    return {
      ...base,
      connected: true,
      error:
        error instanceof InstagramApiError
          ? friendlyError(error)
          : error instanceof Error
            ? `Falha ao ler o Instagram: ${error.message}`
            : "Falha ao ler o Instagram.",
    };
  }
}
