import { readInstagramReport } from "@/lib/server/instagram-insights";

export async function GET() {
  return Response.json(await readInstagramReport(), {
    headers: { "Cache-Control": "no-store" },
  });
}
