import { redirect } from "next/navigation";
import { CmsClient } from "@/components/CmsClient";
import { hasPermission, requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Website CMS",
};

export default async function CmsPage() {
  const auth = await requireAuth();
  if (!auth.ok) redirect("/login");
  if (!hasPermission(auth.user.role, "CMS_MANAGE")) {
    redirect("/dashboard?denied=1");
  }
  return <CmsClient />;
}
