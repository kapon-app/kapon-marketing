import type { NextRequest } from "next/server";
import { listProposals } from "@/lib/server/store";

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
