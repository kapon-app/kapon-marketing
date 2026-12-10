#!/usr/bin/env node
/**
 * Sonda de acesso à Google Ads API (read-only por padrão).
 *
 * Uso:
 *   node scripts/gads-probe.mjs                 # consulta o manager de teste
 *   node scripts/gads-probe.mjs --customer 1331989909 --login 1007475813
 *   node scripts/gads-probe.mjs --create-test-client "Kapon Teste Cliente"
 *
 * Lê as credenciais do `.env.local` (CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN).
 */

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV_PATH = path.join(ROOT, ".env.local");

function readEnv(file) {
  const values = {};
  if (!existsSync(file)) return values;
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[line.slice(0, eq).trim()] = value;
  }
  return values;
}

const env = { ...readEnv(ENV_PATH), ...process.env };
const API_VERSION = env.GOOGLE_ADS_API_VERSION || "v26";
const BASE = `https://googleads.googleapis.com/${API_VERSION}`;

const argv = process.argv.slice(2);
function flag(name, fallback = undefined) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : fallback;
}
const CUSTOMER = String(flag("customer", env.GOOGLE_ADS_CUSTOMER_ID || "3090232805")).replace(/\D/g, "");
const LOGIN = String(flag("login", env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || "3090232805")).replace(/\D/g, "");
const CREATE_NAME = flag("create-test-client");
const RESOURCE = flag("resource");

function requireEnv(...keys) {
  const missing = keys.filter((k) => !env[k]);
  if (missing.length) {
    console.error(`Faltando no .env.local: ${missing.join(", ")}`);
    process.exit(1);
  }
}

async function accessToken() {
  requireEnv("GOOGLE_ADS_CLIENT_ID", "GOOGLE_ADS_CLIENT_SECRET", "GOOGLE_ADS_REFRESH_TOKEN");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_ADS_CLIENT_ID,
      client_secret: env.GOOGLE_ADS_CLIENT_SECRET,
      refresh_token: env.GOOGLE_ADS_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.access_token) {
    throw new Error(`Token: ${res.status} ${JSON.stringify(json).slice(0, 300)}`);
  }
  return json.access_token;
}

async function call(token, method, target, body) {
  const res = await fetch(`${BASE}/${target}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "developer-token": env.GOOGLE_ADS_DEVELOPER_TOKEN || "",
      "x-goog-user-project": env.GOOGLE_ADS_QUOTA_PROJECT || "411500510239",
      "login-customer-id": LOGIN,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { ok: res.ok, status: res.status, json };
}

function explain(error) {
  const err = error?.json?.error;
  const detail = err?.details?.[0];
  const code = detail?.errors?.[0]?.errorCode;
  const messages = (detail?.errors || []).map((e) => e.message);
  return {
    httpStatus: error.status,
    googleStatus: err?.status,
    code: code ? Object.values(code)[0] : undefined,
    messages,
    hint: /CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION/.test(JSON.stringify(error))
      ? "Projeto sem acesso de produção (Explorer/Basic). Contas de teste podem funcionar."
      : undefined,
  };
}

async function main() {
  const token = await accessToken();
  console.log(`API v${API_VERSION} · customer ${CUSTOMER} · login-customer-id ${LOGIN}\n`);

  if (argv.includes("--batch-test")) {
    const body = {
      validateOnly: true,
      mutateOperations: [
        {
          campaignBudgetOperation: {
            create: {
              resourceName: `customers/${CUSTOMER}/campaignBudgets/-1`,
              name: "Teste batch Kapon",
              amountMicros: "1000000",
              explicitlyShared: false,
            },
          },
        },
        {
          campaignOperation: {
            create: {
              resourceName: `customers/${CUSTOMER}/campaigns/-2`,
              name: "Teste batch Kapon campanha",
              status: "PAUSED",
              advertisingChannelType: "SEARCH",
              campaignBudget: `customers/${CUSTOMER}/campaignBudgets/-1`,
              manualCpc: { enhancedCpcEnabled: true },
            },
          },
        },
      ],
    };
    const out = await call(token, "POST", `customers/${CUSTOMER}/googleAds:mutate`, body);
    console.log("batch:", out.ok ? out.json : JSON.stringify(out.json, null, 2));
    if (!out.ok) process.exitCode = 1;
    return;
  }

  if (RESOURCE) {
    const got = await call(token, "GET", RESOURCE);
    console.log(`GET ${RESOURCE}:`, got.ok ? got.json : explain(got));
    if (!got.ok) process.exitCode = 1;
    return;
  }

  if (CREATE_NAME) {
    const created = await call(token, "POST", `customers/${CUSTOMER}:createCustomerClient`, {
      customerClient: {
        descriptiveName: CREATE_NAME,
        currencyCode: "BRL",
        timeZone: "America/Bahia",
      },
    });
    console.log("createCustomerClient:", created.ok ? created.json : explain(created));
    if (!created.ok) process.exitCode = 1;
    return;
  }

  const query = await call(token, "POST", `customers/${CUSTOMER}/googleAds:search`, {
    query:
      "SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.time_zone, customer.manager, customer.test_account FROM customer LIMIT 5",
  });

  if (!query.ok) {
    console.log("Erro:", JSON.stringify(explain(query), null, 2));
    process.exitCode = 1;
    return;
  }

  const rows = query.json?.results ?? [];
  console.log("OK — conta consultada:");
  for (const row of rows) {
    const c = row.customer ?? {};
    console.log(
      `  ${c.id} · ${c.descriptiveName ?? "(sem nome)"} · ${c.currencyCode} · ${c.timeZone} · manager=${c.manager} · teste=${c.testAccount}`,
    );
  }
}

main().catch((error) => {
  console.error("Falhou:", error.message);
  process.exitCode = 1;
});
