import crypto from "crypto";
import { NextResponse } from "next/server";

const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ||
  "237976145164-fnph1bsmel3jnr32autc0ns3hnsjgqqr.apps.googleusercontent.com";

export const GOOGLE_OAUTH_COOKIE = "mandi_google_oauth_v1";

function sanitizeNext(raw: string | null): string | null {
  if (!raw) return null;
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  const origin = forwardedHost
    ? `${forwardedProto}://${forwardedHost}`
    : url.origin;

  const nextPath = sanitizeNext(
    url.searchParams.get("next") ?? url.searchParams.get("redirect")
  );

  const state = crypto.randomBytes(24).toString("hex");
  const rawNonce = crypto.randomBytes(32).toString("base64url");
  const hashedNonce = crypto
    .createHash("sha256")
    .update(rawNonce)
    .digest("hex");

  const callbackUri = `${origin}/api/auth/google/callback`;

  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", GOOGLE_CLIENT_ID);
  googleAuthUrl.searchParams.set("redirect_uri", callbackUri);
  googleAuthUrl.searchParams.set("response_type", "id_token");
  googleAuthUrl.searchParams.set("response_mode", "form_post");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("state", state);
  googleAuthUrl.searchParams.set("nonce", hashedNonce);
  googleAuthUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(googleAuthUrl.toString(), {
    status: 302,
  });

  const isHttps = origin.startsWith("https://");
  response.cookies.set(
    GOOGLE_OAUTH_COOKIE,
    JSON.stringify({ state, rawNonce, next: nextPath }),
    {
      httpOnly: true,
      secure: isHttps,
      // SameSite=None is required so the browser sends this cookie on Google's cross-site form_post
      sameSite: isHttps ? "none" : "lax",
      path: "/api/auth/google/callback",
      maxAge: 60 * 10,
    }
  );

  return response;
}
