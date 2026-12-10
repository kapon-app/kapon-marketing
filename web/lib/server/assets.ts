import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { blobEnabled } from "./state-storage";

/**
 * Armazenamento dos ativos (imagem/vídeo) que a IA publica por API.
 *
 * O Instagram e o TikTok **baixam** o arquivo a partir de uma URL pública, então
 * o dashboard precisa servir os ativos em `assetPublicBaseUrl()`. Em localhost o
 * arquivo só é acessível na máquina local — o envio funciona, mas a publicação
 * via API continua bloqueada até o painel estar publicado em um domínio HTTPS.
 */

const ASSET_DIR =
  process.env.KAPON_ASSET_DIR?.trim() ||
  path.join(process.cwd(), ".data", "assets");

/** Tamanho máximo por ativo: 50 MB (limite do TikTok PULL_FROM_URL). */
export const MAX_ASSET_BYTES = 50 * 1024 * 1024;

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

export interface StoredAsset {
  id: string;
  fileName: string;
  mimeType: string;
  bytes: number;
  url: string;
}

export class AssetError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AssetError";
  }
}

/**
 * URL que as plataformas usam para baixar o ativo. `PUBLIC_ASSET_BASE_URL`
 * permite apontar para um domínio público mesmo rodando o painel em localhost
 * (ex.: um bucket ou o domínio do painel publicado).
 */
export function assetPublicBaseUrl(): string {
  const configured =
    process.env.PUBLIC_ASSET_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.OAUTH_BASE_URL?.trim() ||
    "http://localhost:3000";
  return configured.replace(/\/+$/, "");
}

export function assetUrlFor(fileName: string): string {
  return `${assetPublicBaseUrl()}/assets/${fileName}`;
}

export function assetIsPubliclyReachable(): boolean {
  if (blobEnabled()) return true;

  const base = assetPublicBaseUrl();
  return base.startsWith("https://") && !/\/\/(localhost|127\.0\.0\.1)(:|$)/i.test(base);
}

function ensureDir(): void {
  mkdirSync(/* turbopackIgnore: true */ ASSET_DIR, { recursive: true });
}

function safeName(name: string): string | null {
  if (/^[a-z0-9]{8,32}\.(jpg|png|mp4|mov)$/.test(name)) return name;
  return null;
}

export async function saveAsset(file: File): Promise<StoredAsset> {
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    throw new AssetError(
      "UNSUPPORTED_MEDIA_TYPE",
      415,
      "Formato não suportado. Envie JPG, PNG, MP4 ou MOV.",
    );
  }

  if (file.size === 0) {
    throw new AssetError("EMPTY_FILE", 400, "O arquivo enviado está vazio.");
  }

  if (file.size > MAX_ASSET_BYTES) {
    throw new AssetError(
      "FILE_TOO_LARGE",
      413,
      `Arquivo acima de ${Math.round(MAX_ASSET_BYTES / 1024 / 1024)} MB.`,
    );
  }

  ensureDir();

  const id = randomBytes(12).toString("hex");
  const fileName = `${id}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    let blob: { url: string };
    try {
      blob = await put(`assets/${fileName}`, buffer, {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: file.type,
      });
    } catch (caught) {
      console.error("[assets] falha ao gravar no Vercel Blob", {
        fileName,
        bytes: buffer.byteLength,
        storeId: process.env.BLOB_STORE_ID ?? null,
        hasToken: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
        cause: caught instanceof Error ? `${caught.name}: ${caught.message}` : String(caught),
      });
      throw new AssetError(
        "ASSET_STORAGE_FAILED",
        502,
        "O armazenamento de ativos recusou o arquivo.",
      );
    }

    return {
      id,
      fileName,
      mimeType: file.type,
      bytes: buffer.byteLength,
      url: blob.url,
    };
  }

  writeFileSync(/* turbopackIgnore: true */ path.join(ASSET_DIR, fileName), buffer, {
    mode: 0o600,
  });

  return {
    id,
    fileName,
    mimeType: file.type,
    bytes: buffer.byteLength,
    url: assetUrlFor(fileName),
  };
}

export function readAsset(
  name: string,
): { body: Buffer; mimeType: string } | null {
  // Em serverless os ativos são servidos pelo Vercel Blob, não por esta rota.
  if (blobEnabled()) return null;

  const safe = safeName(name);
  if (!safe) return null;

  const filePath = path.join(ASSET_DIR, safe);
  if (!existsSync(/* turbopackIgnore: true */ filePath)) return null;

  const mimeType =
    Object.entries(ALLOWED_TYPES).find(([, ext]) => safe.endsWith(`.${ext}`))?.[0] ??
    "application/octet-stream";

  return {
    body: readFileSync(/* turbopackIgnore: true */ filePath),
    mimeType,
  };
}

/** Remove o arquivo do ativo a partir da URL salva no item. */
export async function deleteAssetByUrl(url: string): Promise<void> {
  if (blobEnabled()) {
    const { del } = await import("@vercel/blob");
    await del(url);
    return;
  }

  const name = url.split("/").pop() ?? "";
  const safe = safeName(name);
  if (!safe) return;

  const filePath = path.join(ASSET_DIR, safe);
  if (existsSync(/* turbopackIgnore: true */ filePath)) {
    unlinkSync(/* turbopackIgnore: true */ filePath);
  }
}
