"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  User,
  UserPlus,
} from "lucide-react";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { useToast } from "@/components/providers/ToastProvider";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { isSuperAdminEmail, SITE_NAME } from "@/lib/constants";

const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, "");
  if (cleaned.startsWith("+880")) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith("880")) return `0${cleaned.slice(3)}`;
  return cleaned;
}

function sanitizeRedirect(raw: string | null): string | null {
  if (!raw) return null;
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : null;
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

function SignupFormContent() {
  const searchParams = useSearchParams();
  const { success, error: showError } = useToast();

  const explicitRedirect = sanitizeRedirect(
    searchParams.get("redirect") ?? searchParams.get("next")
  );

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  const handleGoogleSignUp = async () => {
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
        showError("Google sign-up failed", error.message);
        setGoogleLoading(false);
      }
    } catch {
      setFormError("Could not start Google sign-up. Please try again.");
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const cleanedPhone = normalizePhone(phone.trim());
    const normalizedEmail = email.trim();

    if (!fullName.trim() || fullName.trim().length < 2) {
      setFormError("Please enter your full name.");
      return;
    }
    if (cleanedPhone && !BD_PHONE_REGEX.test(cleanedPhone)) {
      setFormError("Please enter a valid 11-digit Bangladesh mobile number (01XXXXXXXXX).");
      return;
    }
    if (!normalizedEmail) {
      setFormError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setFormError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setFormError("Supabase is not configured. Please add your environment variables first.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const superAdmin = isSuperAdminEmail(normalizedEmail);
      const targetAfterAuth = explicitRedirect ?? (superAdmin ? "/admin" : "/account");
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        targetAfterAuth
      )}`;

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: callbackUrl,
          data: {
            full_name: fullName.trim(),
            phone: cleanedPhone || null,
          },
        },
      });

      if (error) {
        const lower = error.message.toLowerCase();
        const friendly = lower.includes("rate limit")
          ? "Too many verification emails sent right now. Please try 'Continue with Google' above or try again in a few minutes."
          : lower.includes("already registered")
          ? "An account with this email already exists. Please sign in instead."
          : error.message;
        setFormError(friendly);
        showError("Registration failed", friendly);
        return;
      }

      if (data.session && data.user) {
        await supabase.from("profiles").upsert(
          {
            id: data.user.id,
            email: normalizedEmail,
            full_name: fullName.trim(),
            phone: cleanedPhone || null,
            role: superAdmin ? "super_admin" : "customer",
          },
          { onConflict: "id" }
        );

        success("Account created!", `Welcome to ${SITE_NAME}!`);
        window.location.assign(targetAfterAuth);
      } else {
        setVerificationSent(true);
        success("Verification email sent", "Check your inbox to confirm your account.");
      }
    } catch {
      setFormError("Something went wrong during registration. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (verificationSent) {
    return (
      <div className="mandi-container py-12">
        <div className="mandi-card mx-auto max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="text-xl font-bold text-ink-primary">Check your email</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            We&apos;ve sent a verification link to{" "}
            <strong className="text-ink-primary">{email}</strong>. Click the link in your email to
            activate your {SITE_NAME} account.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href={
                explicitRedirect
                  ? `/login?redirect=${encodeURIComponent(explicitRedirect)}`
                  : "/login"
              }
              className="btn-sky w-full py-2.5"
            >
              Go to Sign In
            </Link>
            <Link href="/" className="btn-sky-outline w-full py-2.5">
              Continue Browsing
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mandi-container py-10 sm:py-14">
      <div className="mx-auto max-w-md">
        <div className="mandi-card overflow-hidden">
          <div className="bg-gradient-to-r from-sky-primary to-sky-dark px-6 py-6 text-white">
            <div className="mb-2 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
              <UserPlus className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-xl font-bold">Create your {SITE_NAME} account</h1>
            <p className="mt-1 text-xs text-sky-100">
              Continue with Google in 1 click or sign up with your email and password.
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
              onClick={handleGoogleSignUp}
              disabled={googleLoading || submitting}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-card-border bg-white px-4 py-2.5 text-sm font-semibold text-ink-primary shadow-sm transition-colors hover:border-sky-primary/60 hover:bg-sky-soft/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <GoogleIcon />
              {googleLoading ? "Connecting to Google..." : "Continue with Google"}
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-card-border" />
              <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                or sign up with email
              </span>
              <div className="flex-grow border-t border-card-border" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="signup-name"
                  className="mb-1.5 block text-xs font-semibold text-ink-primary"
                >
                  Full Name *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rahim Uddin"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-phone"
                  className="mb-1.5 block text-xs font-semibold text-ink-primary"
                >
                  Mobile Number (Bangladesh)
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="mb-1.5 block text-xs font-semibold text-ink-primary"
                >
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-email"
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
                  htmlFor="signup-password"
                  className="mb-1.5 block text-xs font-semibold text-ink-primary"
                >
                  Password *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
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

              <div>
                <label
                  htmlFor="signup-confirm"
                  className="mb-1.5 block text-xs font-semibold text-ink-primary"
                >
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="btn-sky mt-2 w-full py-3 text-sm"
              >
                {submitting ? "Creating account..." : "Create Account"}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="pt-2 text-center text-xs text-ink-secondary">
              Already have an account?{" "}
              <Link
                href={
                  explicitRedirect
                    ? `/login?redirect=${encodeURIComponent(explicitRedirect)}`
                    : "/login"
                }
                className="font-semibold text-sky-primary hover:text-sky-dark hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <StorefrontShell>
      <Suspense
        fallback={
          <div className="mandi-container py-14">
            <div className="mandi-card mx-auto h-[500px] max-w-md animate-pulse" />
          </div>
        }
      >
        <SignupFormContent />
      </Suspense>
    </StorefrontShell>
  );
}
