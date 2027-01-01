import { redirect } from "next/navigation";
import { ImportAndStaffClient } from "@/components/ImportAndStaffClient";
import { hasPermission, requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Data Import & Staff",
};

export default async function ImportSettingsPage() {
  const auth = await requireAuth();
  if (!auth.ok) redirect("/login");
  if (!hasPermission(auth.user.role, "STAFF_AND_IMPORT_MANAGE")) {
    redirect("/dashboard?denied=1");
  }
  return <ImportAndStaffClient currentUserId={auth.user.userId} />;
}
