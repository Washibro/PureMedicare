import type { Role } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "./auth";
import { getAppUrl } from "./env";
import { prisma } from "./prisma";
import { getClientIp, getUserAgent, writeAuditLog } from "./security";

export type Permission =
  | "APPOINTMENTS_MANAGE"
  | "LEADS_MANAGE"
  | "QR_SCAN_AND_GENERATE"
  | "PATIENTS_MANAGE"
  | "CLINICAL_READ"
  | "CLINICAL_WRITE"
  | "INVOICES_CREATE_AND_PAY"
  | "INVOICES_VOID_REFUND"
  | "INVOICES_HARD_DELETE"
  | "FINANCE_VIEW"
  | "EXPENSES_MANAGE"
  | "FINANCE_EXPORT"
  | "INVENTORY_VIEW_AND_USE"
  | "INVENTORY_MANAGE"
  | "CMS_MANAGE"
  | "STAFF_AND_IMPORT_MANAGE";

const ROLE_PERMISSIONS: Readonly<Record<Permission, readonly Role[]>> = {
  APPOINTMENTS_MANAGE: ["DOCTOR", "RECEPTIONIST"],
  LEADS_MANAGE: ["DOCTOR", "RECEPTIONIST"],
  QR_SCAN_AND_GENERATE: ["DOCTOR", "RECEPTIONIST"],
  PATIENTS_MANAGE: ["DOCTOR", "RECEPTIONIST"],
  CLINICAL_READ: ["DOCTOR", "RECEPTIONIST"],
  CLINICAL_WRITE: ["DOCTOR"],
  INVOICES_CREATE_AND_PAY: ["DOCTOR", "RECEPTIONIST"],
  INVOICES_VOID_REFUND: ["DOCTOR"],
  INVOICES_HARD_DELETE: [], // Hard-deleting paid invoices is never allowed for any role.
  FINANCE_VIEW: ["DOCTOR"],
  EXPENSES_MANAGE: ["DOCTOR"],
  FINANCE_EXPORT: ["DOCTOR"],
  INVENTORY_VIEW_AND_USE: ["DOCTOR", "RECEPTIONIST"],
  INVENTORY_MANAGE: ["DOCTOR"],
  CMS_MANAGE: ["DOCTOR"],
  STAFF_AND_IMPORT_MANAGE: ["DOCTOR"],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[permission].includes(role);
}

export interface AuthenticatedStaff {
  userId: string;
  role: Role;
  email: string;
  name: string;
}

export type AuthResult =
  | { ok: true; user: AuthenticatedStaff }
  | { ok: false; response: NextResponse };

export async function requireAuth(): Promise<AuthResult> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }

  // Re-verify account status and password rotation in DB so revocation takes effect immediately.
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      passwordChangedAt: true,
    },
  });

  if (!dbUser || !dbUser.isActive) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Account is inactive" }, { status: 401 }),
    };
  }

  const dbPwdChangedAt = dbUser.passwordChangedAt?.getTime() ?? 0;
  if (dbPwdChangedAt > (session.user.pwdChangedAt ?? 0)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Session invalidated; please sign in again" }, { status: 401 }),
    };
  }

  return {
    ok: true,
    user: {
      userId: dbUser.id,
      role: dbUser.role,
      email: dbUser.email,
      name: dbUser.name,
    },
  };
}

export async function requirePermission(
  permission: Permission,
  req?: Request,
): Promise<AuthResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;

  if (!hasPermission(auth.user.role, permission)) {
    await writeAuditLog({
      userId: auth.user.userId,
      actorRole: auth.user.role,
      action: "ROLE_DENIED",
      entityType: "Permission",
      entityId: permission,
      details: `Role ${auth.user.role} denied ${permission}`,
      ipAddress: getClientIp(req?.headers),
      userAgent: getUserAgent(req?.headers),
    }).catch(() => {});

    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return auth;
}

export function assertSameOrigin(req: Request): NextResponse | null {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return null;

  const originHeader = req.headers.get("origin") ?? req.headers.get("referer");
  if (!originHeader) {
    return NextResponse.json({ error: "Missing origin header" }, { status: 403 });
  }

  try {
    const requestOrigin = new URL(originHeader).origin;
    const expectedOrigin = new URL(getAppUrl()).origin;
    const hostHeader = req.headers.get("host");
    const hostOrigin = hostHeader ? `${new URL(expectedOrigin).protocol}//${hostHeader}` : null;

    if (requestOrigin === expectedOrigin || (hostOrigin && requestOrigin === hostOrigin)) {
      return null;
    }
  } catch {
    // Fall through to 403 below.
  }

  return NextResponse.json({ error: "Cross-origin request blocked" }, { status: 403 });
}
