import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/DashboardShell";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireAuth();
  if (!auth.ok) {
    redirect("/login");
  }

  return (
    <DashboardShell
      user={{
        name: auth.user.name,
        email: auth.user.email,
        role: auth.user.role,
      }}
    >
      {children}
    </DashboardShell>
  );
}
