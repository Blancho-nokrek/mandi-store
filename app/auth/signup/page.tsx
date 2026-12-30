import { redirect } from "next/navigation";

interface LegacyAuthSignupProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LegacyAuthSignupRedirect({
  searchParams,
}: LegacyAuthSignupProps) {
  const params = await searchParams;
  const rawRedirect = params.redirect ?? params.next;
  const target = Array.isArray(rawRedirect) ? rawRedirect[0] : rawRedirect;

  if (target && target.startsWith("/") && !target.startsWith("//")) {
    redirect(`/signup?redirect=${encodeURIComponent(target)}`);
  }

  redirect("/signup");
}
