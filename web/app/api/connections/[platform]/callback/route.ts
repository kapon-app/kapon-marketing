import {
  appBaseUrl,
  connectMeta,
  connectTikTok,
} from "@/lib/server/social";
import { upsertSocialConnection } from "@/lib/server/store";
import { SocialError } from "@/lib/server/types";

const PLATFORMS = new Set(["instagram", "tiktok"]);

function readStateCookie(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;

  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === "kapon_oauth_state") {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

function redirectTo(path: string): Response {
  const secure = appBaseUrl().startsWith("https://") ? "; Secure" : "";
  return new Response(null, {
    status: 302,
    headers: {
      Location: `${appBaseUrl()}${path}`,
      "Set-Cookie": `${[
        "kapon_oauth_state=",
        "Path=/api/connections",
        "HttpOnly",
        "SameSite=Lax",
        "Max-Age=0",
      ].join("; ")}${secure}`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;

  if (!PLATFORMS.has(platform)) {
    return redirectTo("/conexoes?erro=unknown_platform");
  }

  const url = new URL(request.url);
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = readStateCookie(request);

  if (error) {
    const suffix = errorDescription
      ? `&detalhe=${encodeURIComponent(errorDescription)}`
      : "";
    return redirectTo(
      `/conexoes?erro=${encodeURIComponent(error)}${suffix}`,
    );
  }

  if (!code) {
    return redirectTo("/conexoes?erro=missing_code");
  }

  if (!state || !cookieState || state !== cookieState) {
    return redirectTo("/conexoes?erro=state_mismatch");
  }

  if (!cookieState.startsWith(`${platform}:`)) {
    return redirectTo("/conexoes?erro=state_mismatch");
  }

  try {
    const connection =
      platform === "instagram"
        ? await connectMeta(code)
        : await connectTikTok(code);

    await upsertSocialConnection(connection);
    return redirectTo(`/conexoes?conectado=${platform}`);
  } catch (caught) {
    if (caught instanceof SocialError) {
      return redirectTo(
        `/conexoes?erro=${encodeURIComponent(caught.code)}&detalhe=${encodeURIComponent(
          caught.message.slice(0, 220),
        )}`,
      );
    }

    return redirectTo("/conexoes?erro=oauth_failed");
  }
}
