import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const VERSION = "v1";
const KEY_SIZE = 32;

/**
 * Chave de criptografia dos tokens OAuth.
 *
 * Em produção, defina `TOKEN_ENCRYPTION_KEY` (32 bytes em base64 ou hex) e
 * guarde a chave no secret manager — nunca no repositório. Na demo local, a
 * chave é gerada uma vez em `.data/.token-key` (fora do git), para que o token
 * salvo no state também não fique legível no JSON.
 */
function encryptionKey(): Buffer {
  const configured = process.env.TOKEN_ENCRYPTION_KEY?.trim();
  if (configured) {
    const base64 = Buffer.from(configured, "base64");
    if (base64.length === KEY_SIZE) return base64;

    const hex = Buffer.from(configured, "hex");
    if (hex.length === KEY_SIZE) return hex;

    throw new Error(
      "TOKEN_ENCRYPTION_KEY inválida: use 32 bytes em base64 ou hex.",
    );
  }

  const keyFile = path.join(process.cwd(), ".data", ".token-key");
  mkdirSync(/* turbopackIgnore: true */ path.dirname(keyFile), {
    recursive: true,
  });

  if (existsSync(/* turbopackIgnore: true */ keyFile)) {
    const stored = Buffer.from(
      readFileSync(/* turbopackIgnore: true */ keyFile, "utf8").trim(),
      "base64",
    );
    if (stored.length === KEY_SIZE) return stored;
  }

  const generated = randomBytes(KEY_SIZE);
  try {
    writeFileSync(
      /* turbopackIgnore: true */ keyFile,
      generated.toString("base64"),
      { encoding: "utf8", mode: 0o600 },
    );
  } catch {
    throw new Error(
      "Defina TOKEN_ENCRYPTION_KEY (32 bytes em base64 ou hex) para cifrar os tokens: este ambiente não tem disco gravável.",
    );
  }
  return generated;
}

/** De onde vem a chave de cifra: variável de ambiente ou arquivo local. */
export function tokenKeySource(): "env" | "file" {
  return process.env.TOKEN_ENCRYPTION_KEY?.trim() ? "env" : "file";
}

/** AES-256-GCM: base64url(iv).base64url(tag).base64url(ciphertext), com prefixo de versão. */
export function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptSecret(payload: string): string {
  const [version, ivPart, tagPart, dataPart] = payload.split(".");
  if (version !== VERSION || !ivPart || !tagPart || !dataPart) {
    throw new Error("Token criptografado em formato inválido.");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivPart, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));

  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
