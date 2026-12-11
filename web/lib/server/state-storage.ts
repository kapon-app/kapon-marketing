import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Persistência do estado da operação (propostas, execuções, publicações e
 * conexões).
 *
 * Dois drivers, escolhidos por variável de ambiente:
 *
 * - **Vercel Blob** (`BLOB_READ_WRITE_TOKEN`) — obrigatório em serverless. Cada
 *   gravação cria um arquivo novo e imutável (`state/kapon-state-<data>.json`);
 *   a leitura pega o mais recente pelo `list`. Sobrescrever o mesmo caminho não
 *   serve: o CDN do Blob responde `max-age=2592000`, então leituras voltariam
 *   versões antigas por dias.
 * - **Arquivo local** (padrão) — `.data/kapon-state.json`, usado em dev e em
 *   qualquer host com disco.
 */

const STATE_PREFIX = "state/kapon-state";
const STATE_KEEP = 5;

export const stateFile =
  process.env.KAPON_STATE_FILE?.trim() ||
  path.join(process.cwd(), ".data", "kapon-state.json");

export function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function storageDriver(): "blob" | "file" {
  return blobEnabled() ? "blob" : "file";
}

async function latestStateUrl(): Promise<string | null> {
  const { list } = await import("@vercel/blob");
  const { blobs } = await list({ prefix: STATE_PREFIX, limit: 100 });
  const candidates = blobs.filter((blob) => blob.pathname.endsWith(".json"));
  if (candidates.length === 0) return null;

  const ordered = [...candidates].sort(
    (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
  );
  if (ordered.length > STATE_KEEP) {
    const { del } = await import("@vercel/blob");
    for (const old of ordered.slice(STATE_KEEP)) {
      await del(old.url).catch(() => undefined);
    }
  }
  return ordered[0].url;
}

export async function readStateText(): Promise<string | null> {
  if (blobEnabled()) {
    const url = await latestStateUrl();
    if (!url) return null;

    // URL única por versão: o CDN não tem como devolver uma cópia anterior.
    const response = await fetch(url, { cache: "no-store" });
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
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const suffix = Math.random().toString(36).slice(2, 8);
    await put(`${STATE_PREFIX}-${stamp}-${suffix}.json`, json, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: "application/json",
    });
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
 * Cada mutação faz ler → alterar → gravar. Duas mutações próximas (um lote de
 * ativos, por exemplo) podem partir da mesma cópia e a última gravação apaga a
 * anterior. No Blob, o lock é um arquivo criado com `allowOverwrite: false`:
 * criar é atômico e falha se já existe. Em disco local, uma fila no processo
 * resolve.
 *
 * O caminho do lock fica fora de `state/kapon-state` para não ser confundido
 * com uma versão do estado.
 */
const LOCK_PATH = "state/locks/state.lock";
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
