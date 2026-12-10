import { readAsset } from "@/lib/server/assets";

/**
 * Serve os ativos enviados pelo dashboard. É esta URL que o Instagram e o
 * TikTok baixam na publicação via API (PULL_FROM_URL).
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ file: string }> },
) {
  const { file } = await context.params;
  const asset = readAsset(file);

  if (!asset) {
    return new Response("Ativo não encontrado.", { status: 404 });
  }

  return new Response(new Uint8Array(asset.body), {
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(asset.body.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
