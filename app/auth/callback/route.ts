import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { isAdminRole, isSuperAdminEmail } from "@/lib/constants";
import type { Profile } from "@/types/database";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? searchParams.get("redirect");
  const explicitNext =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : null;

  if (code && isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const user = data.user;
      const superAdmin = isSuperAdminEmail(user.email);
      const db = createAdminClient() ?? supabase;

      // Ensure profile row exists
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
                : null,
            phone:
              typeof user.user_metadata?.phone === "string"
                ? user.user_metadata.phone
                : null,
            role: assignedRole,
          },
          { onConflict: "id" }
        );
        role = assignedRole;
      }

      const defaultDest = isAdminRole(role, user.email) ? "/admin" : "/account";
      return NextResponse.redirect(`${origin}${explicitNext ?? defaultDest}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
