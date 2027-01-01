import { NextResponse } from "next/server";
import { TIME_SLOTS, buildActiveSlotKey, parseDateOnlyUtc } from "@/lib/clinic";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/rbac";
import { consumeRateLimit, getClientIp, sha256Hex } from "@/lib/security";
import { bookingSchema } from "@/lib/validation-public";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const dateStr = url.searchParams.get("date") ?? "";
  const dateObj = parseDateOnlyUtc(dateStr);
  if (!dateObj) {
    return NextResponse.json({ error: "Provide date as YYYY-MM-DD" }, { status: 400 });
  }

  const booked = await prisma.appointment.findMany({
    where: {
      appointmentDate: dateObj,
      activeSlotKey: { not: null },
    },
    select: { timeSlot: true },
  });

  // Expose only unavailable slot strings — never patient/guest PII.
  return NextResponse.json({
    date: dateStr,
    slots: TIME_SLOTS,
    bookedSlots: booked.map((b) => b.timeSlot),
  });
}

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const ip = getClientIp(req.headers);
  const limit = await consumeRateLimit({
    key: `book:ip:${sha256Hex(ip)}`,
    maxAttempts: 8,
    windowMs: 60 * 60 * 1000,
    lockMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many booking requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = bookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const dateObj = parseDateOnlyUtc(parsed.data.appointmentDate);
  if (!dateObj) {
    return NextResponse.json({ error: "Invalid appointment date" }, { status: 400 });
  }

  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);
  if (dateObj.getTime() < todayUtc.getTime()) {
    return NextResponse.json({ error: "Please choose today or a future date" }, { status: 400 });
  }

  const service = await prisma.service.findFirst({
    where: { slug: parsed.data.serviceSlug, isPublic: true },
    select: { name: true },
  });
  if (!service) {
    return NextResponse.json({ error: "Selected treatment is unavailable" }, { status: 400 });
  }

  const activeSlotKey = buildActiveSlotKey(parsed.data.appointmentDate, parsed.data.timeSlot);

  try {
    const appointment = await prisma.appointment.create({
      data: {
        serviceName: service.name,
        appointmentDate: dateObj,
        timeSlot: parsed.data.timeSlot,
        activeSlotKey,
        guestName: parsed.data.guestName,
        guestPhone: parsed.data.guestPhone,
        guestAddress: parsed.data.guestAddress || null,
        notes: parsed.data.notes || null,
        status: "PENDING",
      },
      select: {
        id: true,
        serviceName: true,
        appointmentDate: true,
        timeSlot: true,
        status: true,
      },
    });

    return NextResponse.json(
      {
        reference: appointment.id.slice(0, 10).toUpperCase(),
        serviceName: appointment.serviceName,
        date: parsed.data.appointmentDate,
        timeSlot: appointment.timeSlot,
        status: appointment.status,
      },
      { status: 201 },
    );
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: "That time slot was just booked. Please choose another slot." },
        { status: 409 },
      );
    }
    console.error("Booking creation error:", code ?? "unknown");
    return NextResponse.json({ error: "Unable to create appointment" }, { status: 500 });
  }
}
