import { readCampaignOverview } from "@/lib/server/google-ads-read";

export async function GET() {
  return Response.json(await readCampaignOverview(), {
    headers: { "Cache-Control": "no-store" },
  });
}
