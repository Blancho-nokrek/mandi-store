import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { isAdminRole, isSuperAdminEmail } from "@/lib/constants";
import type { Profile } from "@/types/database";

const GOOGLE_OAUTH_COOKIE = "mandi_google_oauth_v1";

interface OAuthCookieState {
  state: string;
  rawNonce: string;
  next: string | null;
}

function getOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  return forwardedHost ? `${forwardedProto}://${forwardedHost}` : url.origin;
}

export async function POST(request: Request) {
  const origin = getOrigin(request);

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(
      `${origin}/login?error=supabase_not_configured`,
      { status: 303 }
    );
  }

  try {
    const formData = await request.formData();
    const idToken = formData.get("id_token");
    const returnedState = formData.get("state");
    const oauthError = formData.get("error");

    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(GOOGLE_OAUTH_COOKIE)?.value;

    const clearCookie = (res: NextResponse) => {
      res.cookies.set(GOOGLE_OAUTH_COOKIE, "", {
        httpOnly: true,
        secure: origin.startsWith("https://"),
        sameSite: origin.startsWith("https://") ? "none" : "lax",
        path: "/api/auth/google/callback",
        maxAge: 0,
      });
      return res;
    };

    if (oauthError || typeof idToken !== "string" || !idToken) {
      return clearCookie(
        NextResponse.redirect(`${origin}/login?error=google_auth_cancelled`, {
          status: 303,
        })
      );
    }

    if (!rawCookie || typeof returnedState !== "string") {
      return clearCookie(
        NextResponse.redirect(`${origin}/login?error=auth_callback_failed`, {
          status: 303,
        })
      );
    }

    let parsedState: OAuthCookieState;
    try {
      parsedState = JSON.parse(rawCookie) as OAuthCookieState;
    } catch {
      return clearCookie(
        NextResponse.redirect(`${origin}/login?error=auth_callback_failed`, {
          status: 303,
        })
      );
    }

    if (!parsedState.state || parsedState.state !== returnedState) {
      return clearCookie(
        NextResponse.redirect(`${origin}/login?error=auth_callback_failed`, {
          status: 303,
        })
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: idToken,
      nonce: parsedState.rawNonce,
    });

    if (error || !data.user) {
      return clearCookie(
        NextResponse.redirect(`${origin}/login?error=auth_callback_failed`, {
          status: 303,
        })
      );
    }

    const user = data.user;
    const superAdmin = isSuperAdminEmail(user.email);
    const db = createAdminClient() ?? supabase;

    const { data: existingProfile } = await db
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .maybeSingle();

    let role = (existingProfile as Pick<Profile, "role"> | null)?.role ?? null;

    if (!existingProfile && user.email) {
      const assignedRole = superAdmin ? "super_admin" : "customer";
      await db.from("profiles").upsert(
        {
          id: user.id,
          email: user.email,
          full_name:
            typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : typeof user.user_metadata?.name === "string"
              ? user.user_metadata.name
              : null,
          avatar_url:
            typeof user.user_metadata?.avatar_url === "string"
              ? user.user_metadata.avatar_url
              : typeof user.user_metadata?.picture === "string"
              ? user.user_metadata.picture
              : null,
          role: assignedRole,
        },
        { onConflict: "id" }
      );
      role = assignedRole;
    }

    const explicitNext =
      parsedState.next &&
      parsedState.next.startsWith("/") &&
      !parsedState.next.startsWith("//")
        ? parsedState.next
        : null;

    const defaultDest = isAdminRole(role, user.email) ? "/admin" : "/account";
    const destination = explicitNext ?? defaultDest;

    return clearCookie(
      NextResponse.redirect(`${origin}${destination}`, { status: 303 })
    );
  } catch {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`, {
      status: 303,
    });
  }
}

export async function GET(request: Request) {
  const origin = getOrigin(request);
  return NextResponse.redirect(`${origin}/login`, { status: 302 });
}
