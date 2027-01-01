import { AppointmentsClient } from "@/components/AppointmentsClient";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Appointments",
};

export default async function AppointmentsPage() {
  const services = await prisma.service.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { name: true },
  });

  return <AppointmentsClient serviceNames={services.map((s) => s.name)} />;
}
