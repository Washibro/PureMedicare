import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Staff Login",
  robots: { index: false, follow: false },
};

export default async function LoginPage(context: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const auth = await requireAuth();
  if (auth.ok) {
    redirect("/dashboard");
  }

  const sp = await context.searchParams;

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-dash-bg px-4 py-12">
      <LoginForm callbackUrl={sp.callbackUrl} />
      <Link href="/" className="mt-6 text-xs font-medium text-ink-muted hover:text-navy">
        Return to public website
      </Link>
    </main>
  );
}
