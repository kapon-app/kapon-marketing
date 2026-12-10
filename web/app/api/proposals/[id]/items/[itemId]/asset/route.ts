import {
  AssetError,
  assetIsPubliclyReachable,
  deleteAssetByUrl,
  saveAsset,
} from "@/lib/server/assets";
import { DecisionError, setItemAssetUrl } from "@/lib/server/store";

interface Params {
  params: Promise<{ id: string; itemId: string }>;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function failure(caught: unknown): Response {
  if (caught instanceof AssetError) {
    return json({ error: caught.code, message: caught.message }, caught.status);
  }
  if (caught instanceof DecisionError) {
    return json({ error: caught.code, message: caught.message }, caught.status);
  }
  console.error("[assets] falha ao anexar ativo", caught);
  return json(
    {
      error: "ASSET_UPLOAD_FAILED",
      message: "Não foi possível salvar o ativo.",
      detail: caught instanceof Error ? `${caught.name}: ${caught.message}` : String(caught),
    },
    500,
  );
}

export async function POST(request: Request, context: Params) {
  const { id, itemId } = await context.params;

  try {
    const form = await request.formData();
    const file = form.get("file");
    const actor = form.get("actor");

    if (!(file instanceof File)) {
      throw new AssetError("FILE_MISSING", 400, "Envie o arquivo no campo file.");
    }

    const asset = await saveAsset(file);
    const { proposal } = await setItemAssetUrl({
      proposalId: id,
      itemId,
      assetUrl: asset.url,
      actor: typeof actor === "string" ? actor : undefined,
    });

    return json({
      asset,
      publicReachable: assetIsPubliclyReachable(),
      item: proposal.organic?.items.find((item) => item.id === itemId) ?? null,
    });
  } catch (caught) {
    return failure(caught);
  }
}

export async function DELETE(request: Request, context: Params) {
  const { id, itemId } = await context.params;

  try {
    const url = new URL(request.url);
    const actor = url.searchParams.get("actor") ?? undefined;
    const current = await setItemAssetUrl({
      proposalId: id,
      itemId,
      assetUrl: null,
      actor,
    });

    if (current.previousUrl) await deleteAssetByUrl(current.previousUrl);

    return json({
      item: current.proposal.organic?.items.find((item) => item.id === itemId) ?? null,
    });
  } catch (caught) {
    return failure(caught);
  }
}
