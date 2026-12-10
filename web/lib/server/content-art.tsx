import { ImageResponse } from "next/og";
import type { OrganicContentItem, OrganicFormat } from "@/lib/types";

/**
 * Arte on-brand de uma peça do calendário: capa tipográfica 1080x1350 (feed,
 * carrossel) ou 1080x1920 (stories, reels). É o que falta entre a copy aprovada
 * e a publicação via API — o Instagram baixa a imagem desta URL.
 *
 * Sem foto real, o card assume o formato editorial: fundo de oceano, tipografia
 * grande e CTA. Não inventa paisagem nem pessoa.
 */

const CITY = "Prado · Bahia";
const HANDLE = "@kapon_app";
const DOMAIN = "kapon.com.br";

const PILLAR_LABEL: Record<OrganicContentItem["pillar"], string> = {
  descoberta: "Descoberta",
  utilidade: "Utilidade",
  prova: "Prova local",
  produto: "Kapon",
};

export function cardSize(format: OrganicFormat): {
  width: number;
  height: number;
  ratio: "feed" | "story";
} {
  if (format === "stories" || format === "reels" || format === "video") {
    return { width: 1080, height: 1920, ratio: "story" };
  }
  return { width: 1080, height: 1350, ratio: "feed" };
}

function hookFontSize(hook: string, ratio: "feed" | "story"): number {
  const length = hook.length;
  const base = ratio === "story" ? 5 : 4;
  if (length <= 34) return ratio === "story" ? 88 : 76;
  if (length <= 52) return ratio === "story" ? 78 : 68;
  if (length <= 74) return ratio === "story" ? 68 : 58;
  if (length <= 96) return ratio === "story" ? 58 : 50;
  return base * 12;
}

export function contentCard(item: OrganicContentItem): ImageResponse {
  const { width, height, ratio } = cardSize(item.format);
  const fontSize = hookFontSize(item.hook, ratio);
  const padding = ratio === "story" ? 96 : 88;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          overflow: "hidden",
          background: "linear-gradient(155deg, #0b2f3f 0%, #071c2a 55%, #04121c 100%)",
          padding,
          color: "#f8f1e6",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -260,
            right: -220,
            width: 760,
            height: 760,
            borderRadius: 380,
            background: "radial-gradient(circle, rgba(55,211,197,0.30) 0%, rgba(55,211,197,0) 68%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: -240,
            right: -200,
            width: 820,
            height: 820,
            borderRadius: 410,
            border: "1px solid rgba(55,211,197,0.22)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: -160,
            right: -120,
            width: 560,
            height: 560,
            borderRadius: 280,
            border: "1px solid rgba(255,255,255,0.10)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -240,
            left: -180,
            width: 620,
            height: 620,
            borderRadius: 310,
            background: "radial-gradient(circle, rgba(255,107,74,0.22) 0%, rgba(255,107,74,0) 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 26,
            right: 26,
            bottom: 26,
            left: 26,
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 26,
          }}
        />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 58,
                height: 58,
                borderRadius: 16,
                background: "#ff6b4a",
                color: "#101010",
                fontSize: 34,
                fontWeight: 800,
              }}
            >
              K
            </div>
            <div
              style={{
                marginLeft: 18,
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: 6,
              }}
            >
              KAPON
            </div>
          </div>
          <div style={{ fontSize: 24, color: "#9fb6c4", letterSpacing: 1 }}>{CITY}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              padding: "10px 20px",
              borderRadius: 999,
              border: "2px solid rgba(255, 107, 74, 0.55)",
              color: "#ff8a6d",
              fontSize: 22,
              letterSpacing: 4,
              textTransform: "uppercase",
            }}
          >
            {PILLAR_LABEL[item.pillar] ?? item.pillar}
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 34,
              fontSize,
              lineHeight: 1.1,
              fontWeight: 800,
              letterSpacing: -1,
              maxWidth: width - padding * 2,
            }}
          >
            {item.hook}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              height: 3,
              width: 96,
              background: "#37d3c5",
              marginBottom: 28,
            }}
          />
          <div style={{ display: "flex", fontSize: 30, fontWeight: 600, color: "#f8f1e6" }}>
            {item.cta}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginTop: 18,
              fontSize: 24,
              color: "#9fb6c4",
            }}
          >
            {HANDLE}
            <span style={{ margin: "0 12px", color: "#37d3c5" }}>·</span>
            {DOMAIN}
          </div>
        </div>
      </div>
    ),
    { width, height },
  );
}
