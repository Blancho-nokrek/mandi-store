"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, ShoppingBag } from "lucide-react";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { useToast } from "@/components/providers/ToastProvider";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { isAdminRole, isSuperAdminEmail, SITE_NAME } from "@/lib/constants";
import type { Profile } from "@/types/database";

function sanitizeRedirect(raw: string | null): string | null {
  if (!raw) return null;
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : null;
}

function getCallbackErrorMessage(code: string | null): string | null {
  if (!code) return null;
  if (code === "supabase_not_configured") {
    return "Supabase environment variables are not configured on this deployment yet.";
  }
  return "Authentication link expired or invalid. Please sign in with your email and password.";
}

function LoginFormContent() {
  const searchParams = useSearchParams();
  const { success, error: showError } = useToast();

  const explicitRedirect = sanitizeRedirect(
    searchParams.get("redirect") ?? searchParams.get("next")
  );
  const callbackError = searchParams.get("error");
  const isAdminLoginTarget = explicitRedirect?.startsWith("/admin") ?? false;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(
    getCallbackErrorMessage(callbackError)
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      setFormError("Please enter both your email address and password.");
      return;
    }

    if (!isSupabaseConfigured()) {
      setFormError("Supabase is not configured. Please add your environment variables first.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        const hint =
          error.message.toLowerCase().includes("invalid login credentials")
            ? "Invalid email or password. If you haven't registered yet, click 'Create an account' below first."
            : error.message.toLowerCase().includes("email not confirmed")
            ? "Your email is not confirmed yet. Please click the verification link sent to your inbox (or disable Confirm Email in Supabase Auth settings)."
            : error.message;
        setFormError(hint);
        showError("Sign in failed", hint);
        return;
      }

      const signedInUser = data.user;
      let userRole: string | null = null;

      if (signedInUser) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("id, role")
          .eq("id", signedInUser.id)
          .maybeSingle();

        const existing = profileData as Pick<Profile, "id" | "role"> | null;
        userRole = existing?.role ?? null;

        // Auto-bootstrap profile row if user signed up before schema.sql was applied
        if (!existing && signedInUser.email) {
          const assignedRole = isSuperAdminEmail(signedInUser.email)
            ? "super_admin"
            : "customer";
          await supabase.from("profiles").upsert(
            {
              id: signedInUser.id,
              email: signedInUser.email,
              full_name:
                typeof signedInUser.user_metadata?.full_name === "string"
                  ? signedInUser.user_metadata.full_name
                  : null,
              phone:
                typeof signedInUser.user_metadata?.phone === "string"
                  ? signedInUser.user_metadata.phone
                  : null,
              role: assignedRole,
            },
            { onConflict: "id" }
          );
          userRole = assignedRole;
        }
      }

      const adminUser = isAdminRole(userRole, signedInUser?.email ?? normalizedEmail);
      const destination = explicitRedirect ?? (adminUser ? "/admin" : "/account");

      success(
        "Welcome back!",
        adminUser
          ? `Signed in with Admin access. Redirecting to ${destination}...`
          : `Signed in to ${SITE_NAME}.`
      );

      // Full page navigation ensures fresh SSR auth cookies reach middleware.ts immediately
      window.location.assign(destination);
    } catch {
      setFormError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mandi-container py-10 sm:py-14">
      <div className="mx-auto max-w-md">
        <div className="mandi-card overflow-hidden">
          {/* Sky Blue Top Banner */}
          <div className="bg-gradient-to-r from-sky-primary to-sky-dark px-6 py-6 text-white">
            <div className="mb-2 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
              {isAdminLoginTarget ? (
                <ShieldCheck className="h-6 w-6 text-white" />
              ) : (
                <ShoppingBag className="h-6 w-6 text-white" />
              )}
            </div>
            <h1 className="text-xl font-bold">
              {isAdminLoginTarget
                ? `${SITE_NAME} Admin Sign In`
                : `Welcome back to ${SITE_NAME}`}
            </h1>
            <p className="mt-1 text-xs text-sky-100">
              {isAdminLoginTarget
                ? "Sign in with your authorized Admin or Super Admin account to access the dashboard."
                : "Sign in to track orders, sync your cart, and manage saved Bangladesh addresses."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-red-700">
                {formError}
              </div>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold text-ink-primary"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-ink-primary"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink-primary"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-sky mt-2 w-full py-3 text-sm"
            >
              {submitting ? "Signing in..." : "Sign In"}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>

            <p className="pt-2 text-center text-xs text-ink-secondary">
              New to {SITE_NAME}?{" "}
              <Link
                href={
                  explicitRedirect
                    ? `/signup?redirect=${encodeURIComponent(explicitRedirect)}`
                    : "/signup"
                }
                className="font-semibold text-sky-primary hover:text-sky-dark hover:underline"
              >
                Create an account
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <StorefrontShell>
      <Suspense
        fallback={
          <div className="mandi-container py-14">
            <div className="mandi-card mx-auto h-96 max-w-md animate-pulse" />
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>
    </StorefrontShell>
  );
}
