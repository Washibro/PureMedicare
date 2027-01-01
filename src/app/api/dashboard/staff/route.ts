import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { createStaffSchema } from "@/lib/validation-step6";

const BCRYPT_ROUNDS = 12;

export async function GET(req: Request) {
  const auth = await requirePermission("STAFF_AND_IMPORT_MANAGE", req);
  if (!auth.ok) return auth.response;

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      lockedUntil: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ items: users });
}

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("STAFF_AND_IMPORT_MANAGE", req);
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: parsed.data.role,
        isActive: true,
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    await writeAuditLog({
      userId: auth.user.userId,
      actorRole: auth.user.role,
      action: "STAFF_CREATED",
      entityType: "User",
      entityId: user.id,
      details: `Created ${user.role} account`,
      ipAddress: getClientIp(req.headers),
      userAgent: getUserAgent(req.headers),
    }).catch(() => {});

    return NextResponse.json(user, { status: 201 });
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "Email already exists" }, { status: 409 });
    }
    throw err;
  }
}
