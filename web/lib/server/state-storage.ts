import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Persistência do estado da operação (propostas, execuções, publicações e
 * conexões).
 *
 * Dois drivers, escolhidos por variável de ambiente:
 *
 * - **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`) — obrigatório em serverless, onde
 *   não existe disco persistente. O JSON fica em `state/kapon-state.json` no
 *   store público; a URL é descoberta com `list` e memorizada no processo.
 * - **Arquivo local** (padrão) — `.data/kapon-state.json`, usado em dev e em
 *   qualquer host com disco.
 */

const BLOB_STATE_PATH = "state/kapon-state.json";

export const stateFile =
  process.env.KAPON_STATE_FILE?.trim() ||
  path.join(process.cwd(), ".data", "kapon-state.json");

export function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function storageDriver(): "blob" | "file" {
  return blobEnabled() ? "blob" : "file";
}

let cachedBlobUrl: string | null = null;
/**
 * Última versão gravada por este processo. O CDN do Vercel Blob pode devolver
 * uma cópia anterior por alguns segundos logo após um `put`, e isso fazia um
 * segundo POST ler estado velho e sobrescrever o primeiro. Enquanto o processo
 * estiver quente, a memória é a leitura mais nova.
 */
let cachedStateText: string | null = null;
let cachedStateAt = 0;
const STATE_CACHE_MS = 2_000;

/** Só a escrita recente deste processo tem prioridade sobre o Blob. */
function freshStateCache(): string | null {
  if (!cachedStateText) return null;
  if (Date.now() - cachedStateAt > STATE_CACHE_MS) return null;
  return cachedStateText;
}

function rememberStateText(json: string): void {
  cachedStateText = json;
  cachedStateAt = Date.now();
}

async function blobStateUrl(): Promise<string | null> {
  if (cachedBlobUrl) return cachedBlobUrl;

  const { list } = await import("@vercel/blob");
  const { blobs } = await list({ prefix: BLOB_STATE_PATH, limit: 10 });
  const found = blobs.find((blob) => blob.pathname === BLOB_STATE_PATH);
  cachedBlobUrl = found?.url ?? null;
  return cachedBlobUrl;
}

export async function readStateText(): Promise<string | null> {
  const fresh = freshStateCache();
  if (fresh) return fresh;

  if (blobEnabled()) {
    const url = await blobStateUrl();
    if (!url) return null;

    const response = await fetch(`${url}?ts=${Date.now()}`, {
      cache: "no-store",
    });
    if (!response.ok) return null;
    const text = await response.text();
    rememberStateText(text);
    return text;
  }

  if (!existsSync(/* turbopackIgnore: true */ stateFile)) return null;
  const text = readFileSync(/* turbopackIgnore: true */ stateFile, "utf8");
  rememberStateText(text);
  return text;
}

export async function writeStateText(json: string): Promise<void> {
  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(BLOB_STATE_PATH, json, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    cachedBlobUrl = blob.url;
    rememberStateText(json);
    return;
  }

  try {
    mkdirSync(/* turbopackIgnore: true */ path.dirname(stateFile), {
      recursive: true,
    });
    writeFileSync(/* turbopackIgnore: true */ stateFile, json, "utf8");
    rememberStateText(json);
  } catch {
    // Em ambiente read-only a demo segue em memória.
    rememberStateText(json);
  }
}
