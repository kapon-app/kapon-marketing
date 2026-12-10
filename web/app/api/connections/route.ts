import { connection } from "next/server";
import { listSocialConnections } from "@/lib/server/store";
import {
  socialStatus,
  toConnectionSummary,
} from "@/lib/server/social";

export async function GET() {
  await connection();

  const status = socialStatus();
  const connections = (await listSocialConnections()).map(toConnectionSummary);

  return Response.json(
    {
      mode: status.mode,
      appBaseUrl: status.appBaseUrl,
      providers: status.providers.map((provider) => ({
        ...provider,
        connection:
          connections.find(
            (connection) => connection.platform === provider.platform,
          ) ?? null,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
