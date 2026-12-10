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

async function blobStateUrl(): Promise<string | null> {
  if (cachedBlobUrl) return cachedBlobUrl;

  const { list } = await import("@vercel/blob");
  const { blobs } = await list({ prefix: BLOB_STATE_PATH, limit: 10 });
  const found = blobs.find((blob) => blob.pathname === BLOB_STATE_PATH);
  cachedBlobUrl = found?.url ?? null;
  return cachedBlobUrl;
}

export async function readStateText(): Promise<string | null> {
  if (blobEnabled()) {
    const url = await blobStateUrl();
    if (!url) return null;

    const response = await fetch(`${url}?ts=${Date.now()}`, {
      cache: "no-store",
    });
    // Falha de leitura NÃO é "estado vazio": quem chama precisa saber a
    // diferença para não semear por cima do estado real.
    if (!response.ok) {
      throw new Error(`STATE_READ_FAILED:${response.status}`);
    }
    return response.text();
  }

  if (!existsSync(/* turbopackIgnore: true */ stateFile)) return null;
  return readFileSync(/* turbopackIgnore: true */ stateFile, "utf8");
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
    return;
  }

  try {
    mkdirSync(/* turbopackIgnore: true */ path.dirname(stateFile), {
      recursive: true,
    });
    writeFileSync(/* turbopackIgnore: true */ stateFile, json, "utf8");
  } catch {
    // Em ambiente read-only a demo segue em memória.
  }
}

/**
 * Exclusão mútua das mutações de estado.
 *
 * O estado é um JSON único e cada mutação faz ler → alterar → gravar. Duas
 * mutações próximas (um lote de ativos, por exemplo) podem partir da mesma
 * cópia e a última gravação apaga a anterior. No Blob, o lock é um arquivo
 * criado com `allowOverwrite: false`: criar é atômico e falha se já existe.
 * Em disco local, uma fila no processo resolve.
 */
const LOCK_PATH = "state/kapon-state.lock";
const LOCK_TTL_MS = 120_000;
const LOCK_DEADLINE_MS = 15_000;

let localQueue: Promise<unknown> = Promise.resolve();

async function acquireBlobLock(): Promise<void> {
  const { put, head, del } = await import("@vercel/blob");
  const deadline = Date.now() + LOCK_DEADLINE_MS;
  let delay = 100;

  for (;;) {
    try {
      await put(LOCK_PATH, String(Date.now()), {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: "text/plain",
      });
      return;
    } catch {
      try {
        const meta = await head(LOCK_PATH);
        const age = Date.now() - new Date(meta.uploadedAt).getTime();
        if (age > LOCK_TTL_MS) {
          await del(LOCK_PATH);
          continue;
        }
      } catch {
        // lock desapareceu entre a tentativa e a checagem: tenta de novo
      }

      if (Date.now() > deadline) {
        throw new Error("STATE_LOCK_TIMEOUT");
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * 2, 800);
    }
  }
}

export async function withStateLock<T>(fn: () => Promise<T>): Promise<T> {
  if (!blobEnabled()) {
    const run = localQueue.then(fn, fn);
    localQueue = run.catch(() => undefined);
    return run;
  }

  await acquireBlobLock();
  try {
    return await fn();
  } finally {
    const { del } = await import("@vercel/blob");
    await del(LOCK_PATH).catch(() => undefined);
  }
}

/**
 * Cópia de cada versão gravada, em `state/history/`. O estado é um arquivo
 * único: se uma gravação ruim passar, a versão anterior continua disponível.
 * Mantém as 20 mais recentes. Falha de backup nunca derruba a operação.
 */
const BACKUP_PREFIX = "state/history/";
const BACKUP_LIMIT = 20;

export async function backupStateText(json: string): Promise<void> {
  if (!blobEnabled()) return;

  try {
    const { put, list, del } = await import("@vercel/blob");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await put(`${BACKUP_PREFIX}kapon-state-${stamp}.json`, json, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });

    const { blobs } = await list({ prefix: BACKUP_PREFIX, limit: 100 });
    const ordered = [...blobs].sort(
      (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
    );
    for (const old of ordered.slice(BACKUP_LIMIT)) {
      await del(old.url).catch(() => undefined);
    }
  } catch (error) {
    console.error("[state] falha ao gravar backup", error);
  }
}
