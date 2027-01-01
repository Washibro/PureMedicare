import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { updateStaffSchema } from "@/lib/validation-step6";

const BCRYPT_ROUNDS = 12;

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("STAFF_AND_IMPORT_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = updateStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 },
    );
  }

  // Prevent locking out oneself accidentally.
  if (id === auth.user.userId && parsed.data.isActive === false) {
    return NextResponse.json({ error: "You cannot deactivate your own account." }, { status: 409 });
  }
  if (id === auth.user.userId && parsed.data.role && parsed.data.role !== "DOCTOR") {
    return NextResponse.json({ error: "You cannot remove your own Doctor role." }, { status: 409 });
  }

  const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;
  if (parsed.data.role !== undefined) data.role = parsed.data.role;
  if (parsed.data.newPassword) {
    data.passwordHash = await bcrypt.hash(parsed.data.newPassword, BCRYPT_ROUNDS);
    data.passwordChangedAt = new Date(); // Invalidates existing JWT sessions immediately.
    data.failedLoginCount = 0;
    data.lockedUntil = null;
  }

  const updated = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });

  await writeAuditLog({
    userId: auth.user.userId,
    actorRole: auth.user.role,
    action: parsed.data.newPassword ? "STAFF_PASSWORD_RESET" : "STAFF_UPDATED",
    entityType: "User",
    entityId: id,
    details: parsed.data.newPassword
      ? "Password reset; prior sessions invalidated"
      : `Updated active=${String(updated.isActive)} role=${updated.role}`,
    ipAddress: getClientIp(req.headers),
    userAgent: getUserAgent(req.headers),
  }).catch(() => {});

  return NextResponse.json(updated);
}
