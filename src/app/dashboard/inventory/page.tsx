import { redirect } from "next/navigation";
import { InventoryClient } from "@/components/InventoryClient";
import { hasPermission, requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Inventory",
};

export default async function InventoryPage() {
  const auth = await requireAuth();
  if (!auth.ok) redirect("/login");
  return <InventoryClient canManage={hasPermission(auth.user.role, "INVENTORY_MANAGE")} />;
}
