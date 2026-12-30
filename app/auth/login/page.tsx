import { redirect } from "next/navigation";

interface LegacyAuthLoginProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LegacyAuthLoginRedirect({
  searchParams,
}: LegacyAuthLoginProps) {
  const params = await searchParams;
  const rawRedirect = params.redirect ?? params.next;
  const target = Array.isArray(rawRedirect) ? rawRedirect[0] : rawRedirect;

  if (target && target.startsWith("/") && !target.startsWith("//")) {
    redirect(`/login?redirect=${encodeURIComponent(target)}`);
  }

  redirect("/login");
}
