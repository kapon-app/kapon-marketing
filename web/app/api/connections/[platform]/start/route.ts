import { randomBytes } from "node:crypto";
import {
  buildMetaAuthorizeUrl,
  buildTikTokAuthorizeUrl,
  appBaseUrl,
} from "@/lib/server/social";
import { SocialError } from "@/lib/server/types";

const PLATFORMS = new Set(["instagram", "tiktok"]);

export async function GET(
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

  const state = `${platform}:${randomBytes(16).toString("hex")}`;

  let location: string;
  try {
    location =
      platform === "instagram"
        ? buildMetaAuthorizeUrl(state)
        : buildTikTokAuthorizeUrl(state);
  } catch (error) {
    if (error instanceof SocialError) {
      return Response.json(
        {
          error: {
            code: error.code,
            message: error.message,
            detail: error.detail,
          },
        },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    throw error;
  }

  const secure = appBaseUrl().startsWith("https://") ? "; Secure" : "";
  const cookie = [
    `kapon_oauth_state=${encodeURIComponent(state)}`,
    "Path=/api/connections",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=600",
  ].join("; ");

  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      "Set-Cookie": `${cookie}${secure}`,
      "Cache-Control": "no-store",
    },
  });
}
