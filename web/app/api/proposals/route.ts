import type { NextRequest } from "next/server";
import {
  createContentProposal,
  listProposals,
} from "@/lib/server/store";
import type { ContentFocus } from "@/lib/server/content-generator";

const FOCUS_OPTIONS: ContentFocus[] = [
  "equilibrado",
  "descoberta",
  "conversao",
  "prova",
];

export async function GET(request: NextRequest) {
  const status = request.nextUrl.searchParams.get("status");
  const channel = request.nextUrl.searchParams.get("channel");

  let items = await listProposals();
  if (status) {
    const normalized = status.toUpperCase();
    items = items.filter((proposal) =>
      normalized === "PENDING"
        ? proposal.status === "PENDING" || proposal.status === "APPROVING"
        : proposal.status === normalized,
    );
  }
  if (channel) {
    items = items.filter((proposal) => proposal.channel === channel);
  }

  return Response.json(
    { items, total: items.length },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: { code: "INVALID_JSON", message: "Corpo JSON inválido." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!body || typeof body !== "object") {
    return Response.json(
      { error: { code: "INVALID_BODY", message: "Corpo da proposta ausente." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const payload = body as Record<string, unknown>;

  const items = payload.items === undefined ? 6 : Number(payload.items);
  if (!Number.isInteger(items) || items < 4 || items > 10) {
    return Response.json(
      {
        error: {
          code: "INVALID_ITEMS",
          message: "A quantidade de peças deve ser um inteiro entre 4 e 10.",
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const focus = payload.focus === undefined ? "equilibrado" : payload.focus;
  if (
    typeof focus !== "string" ||
    !FOCUS_OPTIONS.includes(focus as ContentFocus)
  ) {
    return Response.json(
      {
        error: {
          code: "INVALID_FOCUS",
          message: `Foco inválido. Use: ${FOCUS_OPTIONS.join(", ")}.`,
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const proposal = await createContentProposal({
    items,
    focus: focus as ContentFocus,
  });

  return Response.json(
    { proposal },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
