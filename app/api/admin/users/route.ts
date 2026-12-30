import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { isSuperAdminEmail, SUPER_ADMIN_EMAIL } from "@/lib/constants";
import type { Profile, UserRole } from "@/types/database";

const ASSIGNABLE_ROLES: UserRole[] = ["customer", "vendor", "admin"];

async function verifySuperAdmin() {
  if (!isSupabaseConfigured()) {
    return { error: NextResponse.json({ error: "Supabase not configured" }, { status: 503 }) };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  // Strictly restricted to SUPER_ADMIN_EMAIL only
  if (!isSuperAdminEmail(user.email)) {
    return {
      error: NextResponse.json(
        { error: "Forbidden: Super Admin privileges required" },
        { status: 403 }
      ),
    };
  }

  return { user, db: createAdminClient() ?? supabase };
}

export async function GET(request: Request) {
  const auth = await verifySuperAdmin();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim().toLowerCase();
  const roleFilter = (searchParams.get("role") ?? "").trim();

  let builder = auth.db
    .from("profiles")
    .select("id, email, full_name, phone, avatar_url, role, created_at")
    .order("created_at", { ascending: false });

  if (
    roleFilter &&
    ["customer", "vendor", "admin", "super_admin"].includes(roleFilter)
  ) {
    builder = builder.eq("role", roleFilter);
  }

  const { data, error } = await builder;

  if (error) {
    const fallbackUsers: Profile[] = auth.user.email
      ? [
          {
            id: auth.user.id,
            email: auth.user.email,
            full_name:
              typeof auth.user.user_metadata?.full_name === "string"
                ? auth.user.user_metadata.full_name
                : "Super Admin",
            phone: null,
            avatar_url: null,
            role: "super_admin",
            created_at: auth.user.created_at,
          },
        ]
      : [];
    return NextResponse.json({ users: fallbackUsers });
  }

  let users = (data as Profile[] | null) ?? [];
  if (query) {
    users = users.filter(
      (u) =>
        (u.email ?? "").toLowerCase().includes(query) ||
        (u.full_name ?? "").toLowerCase().includes(query) ||
        (u.phone ?? "").toLowerCase().includes(query)
    );
  }

  return NextResponse.json({ users });
}

interface UpdateRoleBody {
  userId?: string;
  role?: UserRole;
}

export async function PATCH(request: Request) {
  const auth = await verifySuperAdmin();
  if ("error" in auth) return auth.error;

  let body: UpdateRoleBody;
  try {
    body = (await request.json()) as UpdateRoleBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const { userId, role } = body;

  if (!userId || !role) {
    return NextResponse.json(
      { error: "Both userId and role are required" },
      { status: 400 }
    );
  }

  if (!ASSIGNABLE_ROLES.includes(role)) {
    return NextResponse.json(
      {
        error:
          "Invalid role. Assignable roles are 'customer', 'vendor', or 'admin'.",
      },
      { status: 400 }
    );
  }

  const { data: targetData, error: fetchError } = await auth.db
    .from("profiles")
    .select("id, email, role")
    .eq("id", userId)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const target = targetData as Pick<Profile, "id" | "email" | "role"> | null;
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Permanent Super Admin safeguard
  if (isSuperAdminEmail(target.email) || target.role === "super_admin") {
    return NextResponse.json(
      {
        error: `Protected account: ${SUPER_ADMIN_EMAIL} is a permanent Super Admin and cannot be downgraded or modified.`,
      },
      { status: 403 }
    );
  }

  const { data: updated, error: updateError } = await auth.db
    .from("profiles")
    .update({ role })
    .eq("id", userId)
    .select("id, email, full_name, phone, avatar_url, role, created_at")
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ user: updated });
}
