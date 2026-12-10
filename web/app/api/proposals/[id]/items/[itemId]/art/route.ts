import { AssetError, saveAsset } from "@/lib/server/assets";
import { contentCard } from "@/lib/server/content-art";
import { DecisionError, getProposalById, setItemAssetUrl } from "@/lib/server/store";
import type { OrganicContentItem } from "@/lib/types";

interface Params {
  params: Promise<{ id: string; itemId: string }>;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function loadItem(id: string, itemId: string): Promise<OrganicContentItem> {
  const proposal = await getProposalById(id);
  if (!proposal) {
    throw new DecisionError("NOT_FOUND", 404, "Proposta não encontrada.");
  }
  if (!proposal.organic) {
    throw new DecisionError("NOT_ORGANIC", 400, "Esta proposta não é de conteúdo orgânico.");
  }
  const item = proposal.organic.items.find((content) => content.id === itemId);
  if (!item) {
    throw new DecisionError("ITEM_NOT_FOUND", 404, "Item de conteúdo não encontrado.");
  }
  return item;
}

function failure(caught: unknown): Response {
  if (caught instanceof AssetError) {
    return json({ error: caught.code, message: caught.message }, caught.status);
  }
  if (caught instanceof DecisionError) {
    return json({ error: caught.code, message: caught.message }, caught.status);
  }
  console.error("[content-art] falha ao gerar arte", caught);
  return json(
    { error: "ART_RENDER_FAILED", message: "Não foi possível gerar a arte." },
    500,
  );
}

/** Prévia da arte, sem salvar nada: abre no navegador para conferir. */
export async function GET(_request: Request, context: Params) {
  const { id, itemId } = await context.params;

  try {
    const item = await loadItem(id, itemId);
    const image = contentCard(item);
    image.headers.set("Cache-Control", "no-store");
    return image;
  } catch (caught) {
    return failure(caught);
  }
}

/**
 * Gera a arte e anexa ao item como `assetUrl` público — é o que a publicação
 * via API baixa. Regenerar substitui a arte anterior.
 */
export async function POST(request: Request, context: Params) {
  const { id, itemId } = await context.params;

  try {
    const item = await loadItem(id, itemId);
    const image = contentCard(item);
    const png = Buffer.from(await image.arrayBuffer());

    // A API de publicação do Instagram aceita JPEG; o card nasce PNG.
    const { default: sharp } = await import("sharp");
    const jpeg = await sharp(png).jpeg({ quality: 90, mozjpeg: true }).toBuffer();

    const file = new File([jpeg], `${item.id.toLowerCase()}.jpg`, {
      type: "image/jpeg",
    });

    const asset = await saveAsset(file);
    const actor = new URL(request.url).searchParams.get("actor") ?? undefined;

    // O estado é um JSON único no Blob: sob concorrência, uma escrita pode
    // partir de uma cópia anterior e reverter a anterior. Confere no Blob e
    // reaplica até a mudança ficar gravada.
    let persisted: string | undefined;
    let updated: OrganicContentItem | null = null;
    let previousUrl: string | undefined;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const result = await setItemAssetUrl({
        proposalId: id,
        itemId,
        assetUrl: asset.url,
        actor,
      });
      previousUrl = result.previousUrl;
      updated =
        result.proposal.organic?.items.find((content) => content.id === itemId) ?? null;

      const check = await getProposalById(id);
      persisted = check?.organic?.items.find((content) => content.id === itemId)?.assetUrl;
      if (persisted === asset.url) break;
    }

    if (persisted !== asset.url) {
      return json(
        {
          error: "STATE_CONFLICT",
          message:
            "A arte foi gerada, mas o estado não confirmou a gravação. Gere de novo.",
        },
        409,
      );
    }

    return json({
      asset,
      previousUrl: previousUrl ?? null,
      item: updated,
    });
  } catch (caught) {
    return failure(caught);
  }
}
