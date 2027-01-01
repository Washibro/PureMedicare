import { redirect } from "next/navigation";
import { BillingClient } from "@/components/BillingClient";
import { hasPermission, requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Billing",
};

export default async function BillingPage(context: {
  searchParams: Promise<{ search?: string }>;
}) {
  const auth = await requireAuth();
  if (!auth.ok) redirect("/login");
  const sp = await context.searchParams;

  return (
    <BillingClient
      canVoidRefund={hasPermission(auth.user.role, "INVOICES_VOID_REFUND")}
      initialSearch={sp.search ?? ""}
    />
  );
}
