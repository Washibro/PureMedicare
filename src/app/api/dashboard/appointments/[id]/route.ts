import { NextResponse } from "next/server";
import { buildActiveSlotKey, formatDateOnlyUtc } from "@/lib/clinic";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { updateAppointmentStatusSchema } from "@/lib/validation-dashboard";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("APPOINTMENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updateAppointmentStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const existing = await prisma.appointment.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
  }

  const freesSlot = parsed.data.status === "CANCELLED" || parsed.data.status === "NO_SHOW";
  const nextActiveSlotKey = freesSlot
    ? null
    : buildActiveSlotKey(formatDateOnlyUtc(existing.appointmentDate), existing.timeSlot);

  try {
    const updated = await prisma.appointment.update({
      where: { id },
      data: {
        status: parsed.data.status,
        activeSlotKey: nextActiveSlotKey,
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes || null } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: "Cannot reopen appointment: another booking now occupies that slot." },
        { status: 409 },
      );
    }
    throw err;
  }
}
