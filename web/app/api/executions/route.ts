import type { NextRequest } from "next/server";
import { listExecutions } from "@/lib/server/store";

export async function GET(request: NextRequest) {
  const proposalId = request.nextUrl.searchParams.get("proposalId");
  const all = await listExecutions();
  const executions = proposalId
    ? all.filter((execution) => execution.proposalId === proposalId)
    : all;

  return Response.json(
    { items: executions, total: executions.length },
    { headers: { "Cache-Control": "no-store" } },
  );
}
