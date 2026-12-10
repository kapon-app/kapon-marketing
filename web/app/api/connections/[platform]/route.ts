import { removeSocialConnection } from "@/lib/server/store";

const PLATFORMS = new Set(["instagram", "tiktok"]);

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;

  if (!PLATFORMS.has(platform)) {
    return Response.json(
      { error: { code: "UNKNOWN_PLATFORM", message: "Plataforma desconhecida." } },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const removed = await removeSocialConnection(
    platform as "instagram" | "tiktok",
  );

  return Response.json(
    { removed },
    { headers: { "Cache-Control": "no-store" } },
  );
}
