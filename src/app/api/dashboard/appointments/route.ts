import { NextResponse } from "next/server";
import type { AppointmentStatus } from "@prisma/client";
import { buildActiveSlotKey, parseDateOnlyUtc } from "@/lib/clinic";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { createAppointmentDashboardSchema, parsePagination } from "@/lib/validation-dashboard";

const VALID_STATUSES = new Set<string>(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]);

export async function GET(req: Request) {
  const auth = await requirePermission("APPOINTMENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const { page, limit, skip, search } = parsePagination(url.searchParams);
  const statusParam = url.searchParams.get("status");
  const dateParam = url.searchParams.get("date");

  const where = {
    ...(statusParam && VALID_STATUSES.has(statusParam)
      ? { status: statusParam as AppointmentStatus }
      : {}),
    ...(dateParam && parseDateOnlyUtc(dateParam)
      ? { appointmentDate: parseDateOnlyUtc(dateParam)! }
      : {}),
    ...(search
      ? {
          OR: [
            { guestName: { contains: search, mode: "insensitive" as const } },
            { guestPhone: { contains: search } },
            { serviceName: { contains: search, mode: "insensitive" as const } },
            { patient: { fullName: { contains: search, mode: "insensitive" as const } } },
            { patient: { patientCode: { contains: search, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      orderBy: [{ appointmentDate: "asc" }, { timeSlot: "asc" }],
      skip,
      take: limit,
      include: {
        patient: {
          select: { id: true, patientCode: true, fullName: true, phone: true },
        },
      },
    }),
    prisma.appointment.count({ where }),
  ]);

  return NextResponse.json({
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("APPOINTMENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createAppointmentDashboardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const dateObj = parseDateOnlyUtc(parsed.data.appointmentDate)!;
  const activeSlotKey = buildActiveSlotKey(parsed.data.appointmentDate, parsed.data.timeSlot);

  try {
    const appointment = await prisma.appointment.create({
      data: {
        patientId: parsed.data.patientId || null,
        guestName: parsed.data.patientId ? null : parsed.data.guestName || null,
        guestPhone: parsed.data.patientId ? null : parsed.data.guestPhone || null,
        guestAddress: parsed.data.patientId ? null : parsed.data.guestAddress || null,
        serviceName: parsed.data.serviceName,
        appointmentDate: dateObj,
        timeSlot: parsed.data.timeSlot,
        activeSlotKey,
        status: "CONFIRMED",
        notes: parsed.data.notes || null,
      },
    });
    return NextResponse.json(appointment, { status: 201 });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json({ error: "Time slot is already booked" }, { status: 409 });
    }
    throw err;
  }
}
