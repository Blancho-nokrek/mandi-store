"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Crown,
  ShieldCheck,
  ShieldAlert,
  Users,
  Lock,
  Loader2,
  RefreshCw,
} from "lucide-react";
import type { Profile, UserRole } from "@/types/database";
import { isSuperAdminEmail, SUPER_ADMIN_EMAIL } from "@/lib/constants";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/ToastProvider";

const ASSIGNABLE_ROLES: Array<{ value: UserRole; label: string }> = [
  { value: "customer", label: "Customer" },
  { value: "vendor", label: "Vendor" },
  { value: "admin", label: "Admin" },
];

export default function AdminUsersPage() {
  const { success, error: showError } = useToast();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const loadUsers = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setAuthorized(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !isSuperAdminEmail(user.email)) {
        setAuthorized(false);
        setLoading(false);
        return;
      }

      setAuthorized(true);

      const res = await fetch("/api/admin/users");
      const json = (await res.json()) as {
        users?: Profile[];
        error?: string;
      };

      if (res.status === 403 || res.status === 401) {
        setAuthorized(false);
        return;
      }
      if (!res.ok) {
        throw new Error(json.error || "Failed to load users");
      }

      setUsers(json.users ?? []);
    } catch (err) {
      showError(
        "Failed to load users",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (u.email ?? "").toLowerCase().includes(q) ||
        (u.full_name ?? "").toLowerCase().includes(q) ||
        (u.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  const handleRoleChange = async (target: Profile, nextRole: UserRole) => {
    if (isSuperAdminEmail(target.email) || target.role === "super_admin") {
      showError(
        "Protected Account",
        `${SUPER_ADMIN_EMAIL} is a permanent Super Admin and cannot be modified.`
      );
      return;
    }

    setUpdatingId(target.id);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: target.id, role: nextRole }),
      });
      const json = (await res.json()) as { user?: Profile; error?: string };
      if (!res.ok || !json.user) {
        throw new Error(json.error || "Failed to update role");
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? json.user! : u))
      );
      success(
        "User role updated",
        `${target.email} is now "${nextRole.toUpperCase()}"`
      );
    } catch (err) {
      showError(
        "Role update failed",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  if (authorized === false) {
    return (
      <div className="mandi-card mx-auto max-w-lg p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-ink-primary">
          Super Admin Access Required
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
          User &amp; role management is strictly restricted to the permanent
          Super Admin account. Your current account does not have permission to
          view or modify user roles.
        </p>
        <Link href="/admin" className="btn-sky mt-5 inline-flex">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Super Admin Notice */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-sky-soft/60 p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-ink-primary">
              Super Admin Role Control
            </h2>
            <p className="text-xs text-ink-secondary">
              Promote trusted team members to Admin or Vendor, or revoke admin
              access back to Customer. Permanent Super Admin (
              <span className="font-mono font-semibold text-ink-primary">
                {SUPER_ADMIN_EMAIL}
              </span>
              ) is locked and protected.
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mandi-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users by name, email, or phone..."
            className="input-field pl-9"
          />
        </div>

        <div className="flex gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="input-field sm:w-44"
          >
            <option value="all">All Roles</option>
            <option value="super_admin">Super Admin</option>
            <option value="admin">Admin</option>
            <option value="vendor">Vendor</option>
            <option value="customer">Customer</option>
          </select>
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="rounded-lg border border-card-border bg-white px-3 text-ink-secondary hover:bg-sky-soft hover:text-sky-dark"
            title="Refresh users"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="mandi-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-card-border bg-slate-50 text-ink-secondary">
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold">Current Role</th>
                <th className="px-4 py-3 text-right font-semibold">
                  Role Control
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-card-border">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-ink-secondary">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sky-primary" />
                    <p className="mt-2">Loading registered users...</p>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-ink-secondary">
                    <Users className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 font-semibold text-ink-primary">
                      No matching users found
                    </p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isProtectedSuperAdmin =
                    isSuperAdminEmail(u.email) || u.role === "super_admin";
                  const isBusy = updatingId === u.id;

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              isProtectedSuperAdmin
                                ? "bg-amber-100 text-amber-800"
                                : u.role === "admin"
                                ? "bg-sky-soft text-sky-dark"
                                : "bg-slate-100 text-ink-secondary"
                            }`}
                          >
                            {(u.full_name || u.email || "U")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink-primary">
                              {u.full_name || "Unnamed User"}
                            </p>
                            <p className="truncate text-[11px] text-ink-secondary">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {u.phone || "—"}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {new Date(u.created_at).toLocaleDateString("en-BD", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-4 py-3">
                        {isProtectedSuperAdmin ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                            <Crown className="h-3 w-3" />
                            Super Admin
                          </span>
                        ) : u.role === "admin" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-soft px-2.5 py-0.5 text-[11px] font-bold text-sky-dark">
                            <ShieldCheck className="h-3 w-3" />
                            Admin
                          </span>
                        ) : u.role === "vendor" ? (
                          <span className="inline-flex rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                            Vendor
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                            Customer
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isProtectedSuperAdmin ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                            <Lock className="h-3 w-3" />
                            Permanent (Locked)
                          </span>
                        ) : (
                          <select
                            disabled={isBusy}
                            value={u.role}
                            onChange={(e) =>
                              void handleRoleChange(u, e.target.value as UserRole)
                            }
                            className="rounded-lg border border-card-border bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-primary focus:border-sky-primary focus:outline-none focus:ring-2 focus:ring-sky-primary/20 disabled:opacity-60"
                          >
                            {ASSIGNABLE_ROLES.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
