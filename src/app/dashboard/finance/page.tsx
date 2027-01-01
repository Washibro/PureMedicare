import { redirect } from "next/navigation";
import { FinanceClient } from "@/components/FinanceClient";
import { hasPermission, requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Finance",
};

export default async function FinancePage() {
  const auth = await requireAuth();
  if (!auth.ok) redirect("/login");
  if (!hasPermission(auth.user.role, "FINANCE_VIEW")) {
    redirect("/dashboard?denied=1");
  }
  return <FinanceClient />;
}
