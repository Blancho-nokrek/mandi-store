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

function sanitizeRedirect(raw: string | null): string | null {
  if (!raw) return null;
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : null;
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
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const cleanedPhone = phone.replace(/[\s-]/g, "");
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
        setFormError(error.message);
        showError("Registration failed", error.message);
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
              Shop smarter with synced cart, order tracking, wishlist, and faster BD checkout.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {formError}
              </div>
            )}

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
              disabled={submitting}
              className="btn-sky mt-2 w-full py-3 text-sm"
            >
              {submitting ? "Creating account..." : "Create Account"}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>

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
          </form>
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
