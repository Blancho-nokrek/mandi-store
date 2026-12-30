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
  return "Authentication link expired or invalid. Please sign in again.";
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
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
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(
    getCallbackErrorMessage(callbackError)
  );

  const handleGoogleSignIn = async () => {
    setFormError(null);
    if (!isSupabaseConfigured()) {
      setFormError("Supabase is not configured. Please add your environment variables first.");
      return;
    }

    setGoogleLoading(true);
    try {
      const supabase = createClient();
      const nextTarget = explicitRedirect ?? "/account";
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        nextTarget
      )}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });

      if (error) {
        setFormError(error.message);
        showError("Google sign-in failed", error.message);
        setGoogleLoading(false);
      }
    } catch {
      setFormError("Could not start Google sign-in. Please try again.");
      setGoogleLoading(false);
    }
  };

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
            ? "Invalid email or password. If you haven't registered yet, click 'Create an account' below or use Continue with Google."
            : error.message.toLowerCase().includes("email not confirmed")
            ? "Your email is not confirmed yet. Please check your inbox for the verification link."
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
                : "Sign in with Google or your email & password to track orders and shop faster."}
            </p>
          </div>

          <div className="space-y-4 p-6">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-red-700">
                {formError}
              </div>
            )}

            {/* Continue with Google */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || submitting}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-card-border bg-white px-4 py-2.5 text-sm font-semibold text-ink-primary shadow-sm transition-colors hover:border-sky-primary/60 hover:bg-sky-soft/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <GoogleIcon />
              {googleLoading ? "Connecting to Google..." : "Continue with Google"}
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-card-border" />
              <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                or sign in with email
              </span>
              <div className="flex-grow border-t border-card-border" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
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
                disabled={submitting || googleLoading}
                className="btn-sky mt-2 w-full py-3 text-sm"
              >
                {submitting ? "Signing in..." : "Sign In"}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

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
          </div>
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
