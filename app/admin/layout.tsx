import React from "react";
import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { isAdminRole, isSuperAdminEmail } from "@/lib/constants";
import { AdminShell } from "@/components/admin/AdminSidebar";
import type { Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    redirect("/login?redirect=/admin");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/admin");
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  const profile = profileData as Pick<
    Profile,
    "id" | "email" | "full_name" | "role"
  > | null;

  const superAdmin = isSuperAdminEmail(user.email);
  const hasAdminAccess = isAdminRole(profile?.role, user.email);

  if (!hasAdminAccess) {
    redirect("/");
  }

  const metadataName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : null;

  const userName =
    profile?.full_name ||
    metadataName ||
    user.email?.split("@")[0] ||
    "Admin";

  const userRole = superAdmin ? "super_admin" : profile?.role || "admin";

  return (
    <AdminShell
      isSuperAdmin={superAdmin}
      userName={userName}
      userEmail={user.email ?? ""}
      userRole={userRole}
    >
      {children}
    </AdminShell>
  );
}
