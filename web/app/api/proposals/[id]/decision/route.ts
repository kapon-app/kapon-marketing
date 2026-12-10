import { DecisionError, decideProposal } from "@/lib/server/store";
import type { DecisionAction } from "@/lib/server/types";

const ACTIONS: DecisionAction[] = ["approve", "request-changes", "reject"];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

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
      { error: { code: "INVALID_BODY", message: "Corpo da decisão ausente." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const payload = body as Record<string, unknown>;
  const action = payload.action;
  if (typeof action !== "string" || !ACTIONS.includes(action as DecisionAction)) {
    return Response.json(
      {
        error: {
          code: "INVALID_ACTION",
          message: "Ação deve ser approve, request-changes ou reject.",
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const version =
    typeof payload.version === "number" && Number.isFinite(payload.version)
      ? payload.version
      : undefined;

  try {
    const result = await decideProposal({
      id,
      action: action as DecisionAction,
      comment: typeof payload.comment === "string" ? payload.comment : undefined,
      reason: typeof payload.reason === "string" ? payload.reason : undefined,
      actor: typeof payload.actor === "string" ? payload.actor : undefined,
      version,
    });

    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof DecisionError) {
      return Response.json(
        {
          error: {
            code: error.code,
            message: error.message,
            detail: error.detail,
          },
        },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }

    return Response.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Não foi possível registrar a decisão.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
