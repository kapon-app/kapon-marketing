import {
  DecisionError,
  listPublicationsForProposal,
  recordPublication,
} from "@/lib/server/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  return Response.json(
    { items: await listPublicationsForProposal(id) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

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
      { error: { code: "INVALID_BODY", message: "Corpo da publicação ausente." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const payload = body as Record<string, unknown>;
  if (typeof payload.itemId !== "string" || typeof payload.postUrl !== "string") {
    return Response.json(
      {
        error: {
          code: "INVALID_BODY",
          message: "Informe itemId e postUrl.",
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const result = await recordPublication({
      proposalId: id,
      itemId: payload.itemId,
      postUrl: payload.postUrl,
      note: typeof payload.note === "string" ? payload.note : undefined,
      actor: typeof payload.actor === "string" ? payload.actor : undefined,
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
          message: "Não foi possível registrar a publicação.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
