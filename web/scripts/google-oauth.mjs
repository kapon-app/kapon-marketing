#!/usr/bin/env node
/**
 * Gera GOOGLE_ADS_REFRESH_TOKEN para o adaptador Google Ads.
 *
 * Não usa dependências externas. Fluxo:
 *   1. lê CLIENT_ID/CLIENT_SECRET do ambiente ou de `.env.local`;
 *   2. sobe um servidor local no redirect URI;
 *   3. abre o consentimento do Google com PKCE e escopo `adwords`;
 *   4. troca o `code` por access_token + refresh_token;
 *   5. chama `customers:listAccessibleCustomers` para confirmar o acesso;
 *   6. com `--write`, grava as credenciais no `.env.local`.
 *
 * Uso:
 *   npm run google:oauth
 *   npm run google:oauth -- --write
 *   npm run google:oauth -- --check
 *
 * Requisitos no Google Cloud:
 *   - Google Ads API habilitada no projeto;
 *   - OAuth client do tipo "App para computador" (Desktop app) — recomendado,
 *     pois aceita loopback sem cadastrar redirect. Se for "Web application",
 *     cadastre exatamente o redirect abaixo em "URIs de redirecionamento".
 */

import http from "node:http";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import readline from "node:readline/promises";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV_PATH = path.join(ROOT, ".env.local");
const SCOPE = "https://www.googleapis.com/auth/adwords";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

const args = new Set(process.argv.slice(2));
const WRITE = args.has("--write");
const CHECK_ONLY = args.has("--check");
const NO_OPEN = args.has("--no-open");

// Porta padrão do loopback; pode ser sobrescrita por OAUTH_PORT.
const PORT = Number(process.env.OAUTH_PORT ?? 53682);
// Tempo de espera pelo consentimento; aumente em telas com passkey/2FA.
const TIMEOUT_MS = Number(process.env.OAUTH_TIMEOUT_MS ?? 10 * 60_000);
const REDIRECT_URI =
  process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim() ||
  `http://localhost:${PORT}/oauth2callback`;

function log(message = "") {
  process.stdout.write(`${message}\n`);
}

function fail(message, hint) {
  log(`\n✖ ${message}`);
  if (hint) log(`  ${hint}`);
  process.exitCode = 1;
}

/** Lê `.env.local` em pares chave/valor simples (sem expandir variáveis). */
function readEnvFile(file) {
  const values = {};
  if (!existsSync(file)) return values;
  for (const rawLine of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

const fileEnv = readEnvFile(ENV_PATH);

const API_VERSION = envValue("GOOGLE_ADS_API_VERSION") || "v26";

function envValue(key) {
  const fromProcess = process.env[key]?.trim();
  if (fromProcess) return fromProcess;
  return fileEnv[key]?.trim() || "";
}

async function prompt(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = (await rl.question(question)).trim();
  rl.close();
  return answer;
}

/** Prompt sem eco (para segredos), com fallback em terminais não interativos. */
async function promptHidden(question) {
  if (!process.stdin.isTTY) return prompt(question);

  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    let value = "";
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off("data", onData);
      process.stdout.write("\n");
      resolve(result);
    };

    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") return finish(value.trim());
        if (char === "\u0003") {
          finish("");
          process.exit(1);
        }
        if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
        } else if (char >= " ") {
          value += char;
        }
      }
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdin.on("data", onData);
  });
}

function base64url(buffer) {
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function openBrowser(url) {
  try {
    if (process.platform === "win32") {
      execFile("cmd", ["/c", "start", "", url]);
    } else if (process.platform === "darwin") {
      execFile("open", [url]);
    } else {
      execFile("xdg-open", [url]);
    }
  } catch {
    // O usuário ainda pode abrir o link manualmente.
  }
}

async function postForm(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
  });
  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  if (!response.ok) {
    throw new Error(errorMessage(parsed) ?? text.slice(0, 240));
  }
  return parsed;
}

function errorMessage(value) {
  if (!value || typeof value !== "object") return undefined;
  const record = value;
  const error = record.error;
  if (error && typeof error === "object" && typeof error.message === "string") {
    return error.message;
  }
  if (typeof error === "string" && error) {
    return typeof record.error_description === "string"
      ? `${error}: ${record.error_description}`
      : error;
  }
  return undefined;
}

/** Troca refresh_token por access_token. */
async function refreshAccessToken({ clientId, clientSecret, refreshToken }) {
  const payload = await postForm(TOKEN_URL, {
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  if (!payload?.access_token) {
    throw new Error("O Google não retornou access_token.");
  }
  return payload.access_token;
}

/** Lista as contas acessíveis pelo usuário (read-only, sem customer ID). */
async function listAccessibleCustomers(accessToken) {
  const response = await fetch(
    `https://googleads.googleapis.com/${API_VERSION}/customers:listAccessibleCustomers`,
    { headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" } },
  );
  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!response.ok) {
    const detail = errorMessage(parsed) ?? text.slice(0, 240);
    const hint = /CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION|ACTION_NOT_PERMITTED/.test(text)
      ? "O projeto Google Cloud está com acesso Test. Aplique para Explorer em console.cloud.google.com/google/ads-apis/overview."
      : undefined;
    throw new Error(`Google Ads ${response.status}: ${detail}${hint ? `\n  ${hint}` : ""}`);
  }

  const names = Array.isArray(parsed?.resourceNames) ? parsed.resourceNames : [];
  return names.map((name) => String(name).replace(/^customers\//, ""));
}

function formatCustomerId(cid) {
  const digits = cid.replace(/\D/g, "");
  if (digits.length !== 10) return cid;
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function mask(value, keep = 6) {
  if (!value) return "(vazio)";
  if (value.length <= keep * 2) return `${value.slice(0, 3)}…`;
  return `${value.slice(0, keep)}…${value.slice(-keep)}`;
}

/** Atualiza ou insere uma chave no `.env.local`, preservando o restante. */
function writeEnvKey(contents, key, value) {
  const lines = contents
    .replace(/\r\n/g, "\n")
    .replace(/\n+$/, "")
    .split("\n");
  const exact = new RegExp(`^\\s*${key}\\s*=`);
  const commented = new RegExp(`^\\s*#\\s*${key}\\s*=`);
  let written = false;

  const next = lines.map((line) => {
    if (exact.test(line)) {
      written = true;
      return `${key}=${value}`;
    }
    if (!written && commented.test(line)) {
      written = true;
      return `${key}=${value}`;
    }
    return line;
  });

  if (!written) next.push(`${key}=${value}`);
  return `${next.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;}

function saveCredentials({ clientId, clientSecret, refreshToken }) {
  const current = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, "utf8") : "";
  let contents = current;
  contents = writeEnvKey(contents, "GOOGLE_ADS_CLIENT_ID", clientId);
  contents = writeEnvKey(contents, "GOOGLE_ADS_CLIENT_SECRET", clientSecret);
  contents = writeEnvKey(contents, "GOOGLE_ADS_REFRESH_TOKEN", refreshToken);
  writeFileSync(ENV_PATH, contents, { encoding: "utf8", mode: 0o600 });
  log(`\n✔ Credenciais gravadas em ${path.relative(process.cwd(), ENV_PATH)}`);
  log("  Reinicie o `npm run dev` para carregar o novo `.env.local`.");
}

async function resolveClientCredentials() {
  let clientId = envValue("GOOGLE_ADS_CLIENT_ID");
  let clientSecret = envValue("GOOGLE_ADS_CLIENT_SECRET");

  if (!clientId) {
    log("Não encontrei GOOGLE_ADS_CLIENT_ID no ambiente nem em `.env.local`.");
    clientId = await prompt("Client ID: ");
  }
  if (!clientSecret) {
    log("Não encontrei GOOGLE_ADS_CLIENT_SECRET.");
    clientSecret = await promptHidden("Client Secret (não será exibido): ");
  }
  if (!clientId || !clientSecret) {
    throw new Error("Client ID e Client Secret são obrigatórios.");
  }

  const check = checkClientIdShape(clientId);
  if (check.error) {
    throw new Error(`${check.error}\n  Valor recebido: ${clientId}`);
  }
  if (check.warning) log(`⚠ ${check.warning}`);

  log(`\nClient ID: ${clientId}`);
  if (check.projectNumber) log(`Projeto (número): ${check.projectNumber}`);
  log(`Client secret: ${clientSecret.length} caracteres`);

  await verifyClientCredentials({ clientId, clientSecret });

  return { clientId, clientSecret };
}

/** Valida o formato do client ID antes de qualquer chamada ao Google. */
function checkClientIdShape(clientId) {
  if (/[^\x20-\x7E]/.test(clientId) || /\s/.test(clientId)) {
    return { error: "O Client ID contém espaço ou caractere inválido. Copie novamente." };
  }
  if (!clientId.endsWith(".apps.googleusercontent.com")) {
    return {
      error:
        "Isso não parece um Client ID de OAuth (deve terminar em .apps.googleusercontent.com). " +
        "Você provavelmente copiou o Project ID, o número do projeto ou o client secret.",
    };
  }
  const match = clientId.match(/^(\d+)-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/);
  if (!match) {
    return {
      warning: "Formato incomum de Client ID; vou testar mesmo assim.",
      projectNumber: clientId.split("-")[0],
    };
  }
  return { projectNumber: match[1] };
}

/**
 * Pré-checagem sem navegador: envia um `code` inexistente ao endpoint de token.
 * - cliente válido → `invalid_grant` (o client existe; o code é que é inválido);
 * - cliente inválido → `invalid_client`.
 * Isso pega client ID truncado, secret errado e client excluído antes do consentimento.
 */
async function verifyClientCredentials({ clientId, clientSecret }) {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code: "kapon-preflight",
      grant_type: "authorization_code",
      redirect_uri: REDIRECT_URI,
    }),
  });
  const text = await response.text();

  if (text.includes("invalid_client")) {
    throw new Error(
      "O Google não reconhece este Client ID/Secret (invalid_client).\n" +
        "  Confira em console.cloud.google.com/auth/clients:\n" +
        "   • se o client existe e é do tipo Desktop ou Web;\n" +
        "   • se o valor copiado é o ID completo (não o truncado com \"...\");\n" +
        "   • se pertence ao mesmo projeto da Google Ads API;\n" +
        "   • se o secret corresponde a esse client (e não foi rotacionado);\n" +
        "   • se o client foi criado agora, aguarde de 5 minutos a algumas horas\n" +
        "     (o Google avisa que a configuração pode demorar para propagar).",
    );
  }
  if (text.includes("redirect_uri_mismatch")) {
    log(
      `⚠ Este client é do tipo Web e não aceita ${REDIRECT_URI}.\n` +
        "  Cadastre esse redirect no client ou crie um client Desktop (recomendado).",
    );
  }
  log("✔ Client ID/Secret reconhecidos pelo Google.");
}

async function reportAccounts(accessToken) {
  const configured = envValue("GOOGLE_ADS_CUSTOMER_ID");
  try {
    const customers = await listAccessibleCustomers(accessToken);
    if (customers.length === 0) {
      log("\n⚠ Nenhuma conta acessível retornada. Confira se o usuário tem acesso à conta Kapon.");
      return;
    }
    log("\nContas acessíveis por este login:");
    for (const cid of customers) {
      const marker = configured && cid === configured.replace(/\D/g, "") ? "  ← GOOGLE_ADS_CUSTOMER_ID" : "";
      log(`  • ${cid} (${formatCustomerId(cid)})${marker}`);
    }
    if (configured && !customers.includes(configured.replace(/\D/g, ""))) {
      log(
        `\n⚠ O CUSTOMER_ID configurado (${configured}) não apareceu na lista.` +
          "\n  Ajuste GOOGLE_ADS_CUSTOMER_ID ou confirme o acesso do usuário a essa conta.",
      );
    }
  } catch (error) {
    log(`\n⚠ OAuth ok, mas a checagem na API falhou: ${error.message}`);
  }
}

async function runCheck() {
  const { clientId, clientSecret } = await resolveClientCredentials();
  const refreshToken = envValue("GOOGLE_ADS_REFRESH_TOKEN");
  if (!refreshToken) {
    throw new Error("GOOGLE_ADS_REFRESH_TOKEN não encontrado no ambiente nem em `.env.local`.");
  }
  log("Trocando refresh_token por access_token…");
  const accessToken = await refreshAccessToken({ clientId, clientSecret, refreshToken });
  log("✔ OAuth válido.");
  await reportAccounts(accessToken);
}

async function runConsent() {
  const { clientId, clientSecret } = await resolveClientCredentials();

  const state = base64url(crypto.randomBytes(16));
  const verifier = base64url(crypto.randomBytes(32));
  const challenge = base64url(crypto.createHash("sha256").update(verifier).digest());

  const authUrl = new URL(AUTH_URL);
  authUrl.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();

  log("Abrindo o consentimento do Google…");
  log(`Se o navegador não abrir, acesse:\n${authUrl.toString()}\n`);

  const code = await new Promise((resolve, reject) => {
    let timer;
    let settled = false;

    const finish = (settle, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (server.listening) server.close();
      settle(value);
    };

    const server = http.createServer((request, response) => {
      const requestUrl = new URL(request.url ?? "/", REDIRECT_URI);
      if (requestUrl.pathname !== "/oauth2callback") {
        response.writeHead(404).end();
        return;
      }

      const error = requestUrl.searchParams.get("error");
      const returnedState = requestUrl.searchParams.get("state");
      const returnedCode = requestUrl.searchParams.get("code");

      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      if (error) {
        response.end("<h2>Autorização negada.</h2><p>Volte ao terminal.</p>");
        finish(reject, new Error(`Consentimento recusado: ${error}`));
        return;
      }
      if (returnedState !== state) {
        response.end("<h2>Estado inválido.</h2><p>Volte ao terminal e tente novamente.</p>");
        finish(reject, new Error("State do OAuth não confere. Tente novamente."));
        return;
      }
      if (!returnedCode) {
        response.end("<h2>Sem código de autorização.</h2>");
        finish(reject, new Error("O Google não retornou o parâmetro code."));
        return;
      }

      response.end("<h2>Autorização recebida.</h2><p>Pode voltar ao terminal.</p>");
      finish(resolve, returnedCode);
    });

    server.on("error", (error) => finish(reject, error));
    server.listen(PORT, "127.0.0.1", () => {
      if (!NO_OPEN) openBrowser(authUrl.toString());
    });

    timer = setTimeout(
      () =>
        finish(
          reject,
          new Error(
            `Tempo esgotado (${Math.round(TIMEOUT_MS / 60_000)} min) esperando o consentimento.`,
          ),
        ),
      TIMEOUT_MS,
    );
  });

  log("Trocando o código por tokens…");
  const payload = await postForm(TOKEN_URL, {
    client_id: clientId,
    client_secret: clientSecret,
    code,
    grant_type: "authorization_code",
    redirect_uri: REDIRECT_URI,
    code_verifier: verifier,
  });

  const accessToken = payload?.access_token;
  const refreshToken = payload?.refresh_token;

  if (!accessToken) throw new Error("O Google não retornou access_token.");
  log("✔ OAuth concluído.");
  log(`  Escopo concedido: ${payload?.scope ?? "(não informado)"}`);
  log(`  Access token: ${mask(String(accessToken))}`);

  if (!refreshToken) {
    log(
      "\n⚠ O Google não retornou refresh_token. Isso acontece quando o app já foi autorizado antes.\n  Revogue o acesso em myaccount.google.com/permissions e rode de novo.",
    );
  } else {
    log(`  Refresh token: ${refreshToken}`);
  }

  await reportAccounts(String(accessToken));

  if (refreshToken && WRITE) {
    saveCredentials({ clientId, clientSecret, refreshToken: String(refreshToken) });
  } else if (refreshToken) {
    log(
      "\nPara gravar automaticamente no `.env.local`, rode:\n  npm run google:oauth -- --write",
    );
  }

  log("\nDepois de configurar, valide sem publicar nada:");
  log("  GOOGLE_ADS_MODE=validate npm run dev");
  log("  abra a proposta P-1042 e aprove — o dry-run usa validateOnly.");
}

async function main() {
  if (args.has("--help") || args.has("-h")) {
    log(`Uso: npm run google:oauth -- [--write] [--check] [--no-open]\n
  --write    grava CLIENT_ID, CLIENT_SECRET e REFRESH_TOKEN no .env.local
  --check    apenas valida o refresh_token atual e lista contas acessíveis
  --no-open  não tenta abrir o navegador

Variáveis: GOOGLE_ADS_CLIENT_ID, GOOGLE_ADS_CLIENT_SECRET, GOOGLE_ADS_REFRESH_TOKEN,
GOOGLE_ADS_CUSTOMER_ID (opcional), GOOGLE_ADS_API_VERSION (padrão v26),
OAUTH_TIMEOUT_MS (padrão 600000 = 10 min), OAUTH_PORT (padrão 53682).
Redirect: ${REDIRECT_URI}`);
    return;
  }

  log("Kapon · OAuth Google Ads");
  log(`Redirect local: ${REDIRECT_URI}`);
  log(`Versão da API: ${API_VERSION}\n`);

  if (CHECK_ONLY) {
    await runCheck();
  } else {
    await runConsent();
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() ===
    fileURLToPath(import.meta.url).toLowerCase();

if (isMain) {
  main().catch((error) => {
    fail(error?.message ?? String(error));
    if (/invalid_client/.test(String(error?.message))) {
      log(
        "  Confira se o Client ID/Secret pertencem ao projeto certo e são de um OAuth client válido.",
      );
    }
  });
}

export { writeEnvKey };
