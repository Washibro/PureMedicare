import { NextResponse } from "next/server";
import { parseDateOnlyUtc } from "@/lib/clinic";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, hasPermission, requirePermission } from "@/lib/rbac";
import { logSessionSchema } from "@/lib/validation-dashboard";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; packageId: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("PATIENTS_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id, packageId } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const parsed = logSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const canWriteClinical = hasPermission(auth.user.role, "CLINICAL_WRITE");
  if (parsed.data.clinicalNotes && !canWriteClinical) {
    return NextResponse.json(
      { error: "Only the Doctor can add clinical session notes" },
      { status: 403 },
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const pkg = await tx.treatmentPackage.findFirst({
        where: { id: packageId, patientId: id },
      });
      if (!pkg) {
        return { error: "Package not found", status: 404 as const };
      }
      if (pkg.completedSessions >= pkg.totalSessions) {
        return { error: "All sessions are already completed", status: 409 as const };
      }

      const sessionNumber = pkg.completedSessions + 1;
      const nextStatus = sessionNumber >= pkg.totalSessions ? "COMPLETED" : "ACTIVE";
      const nextDueDate =
        nextStatus === "COMPLETED"
          ? null
          : parsed.data.nextDueDate
            ? parseDateOnlyUtc(parsed.data.nextDueDate)
            : pkg.nextDueDate;

      const updatedPkg = await tx.treatmentPackage.update({
        where: { id: pkg.id },
        data: {
          completedSessions: sessionNumber,
          status: nextStatus,
          nextDueDate,
        },
      });

      const sessionLog = await tx.sessionLog.create({
        data: {
          packageId: pkg.id,
          sessionNumber,
          clinicalNotes: canWriteClinical ? parsed.data.clinicalNotes || null : null,
        },
      });

      return { updatedPkg, sessionLog, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json({ error: "Session already logged concurrently" }, { status: 409 });
    }
    throw err;
  }
}
