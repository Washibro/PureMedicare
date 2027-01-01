import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("EXPENSES_MANAGE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.expense.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Expense not found" }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.expense.delete({ where: { id } });
    await writeAuditLog(
      {
        userId: auth.user.userId,
        actorRole: auth.user.role,
        action: "EXPENSE_DELETED",
        entityType: "Expense",
        entityId: id,
        details: `Deleted ${existing.category} expense ${existing.amount.toString()}`,
        ipAddress: getClientIp(req.headers),
        userAgent: getUserAgent(req.headers),
      },
      tx,
    );
  });

  return NextResponse.json({ deleted: true });
}
