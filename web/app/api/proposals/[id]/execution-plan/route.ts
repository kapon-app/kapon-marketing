import { previewExecutionPlan } from "@/lib/server/execution";
import { getProposalById } from "@/lib/server/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const proposal = await getProposalById(id);

  if (!proposal) {
    return Response.json(
      { error: { code: "NOT_FOUND", message: "Proposta não encontrada." } },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(previewExecutionPlan(proposal), {
    headers: { "Cache-Control": "no-store" },
  });
}
