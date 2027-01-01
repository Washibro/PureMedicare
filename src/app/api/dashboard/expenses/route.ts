import { NextResponse } from "next/server";
import { parseDateOnlyUtc } from "@/lib/clinic";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { createExpenseSchema } from "@/lib/validation-step6";

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("EXPENSES_MANAGE", req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createExpenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const expense = await prisma.expense.create({
    data: {
      title: parsed.data.title,
      category: parsed.data.category,
      amount: parsed.data.amount.toFixed(2),
      expenseDate: parsed.data.expenseDate
        ? parseDateOnlyUtc(parsed.data.expenseDate)!
        : new Date(),
      notes: parsed.data.notes || null,
      recordedBy: auth.user.userId,
    },
  });

  await writeAuditLog({
    userId: auth.user.userId,
    actorRole: auth.user.role,
    action: "EXPENSE_RECORDED",
    entityType: "Expense",
    entityId: expense.id,
    details: `Logged ${expense.category} expense ${expense.amount.toString()}`,
    ipAddress: getClientIp(req.headers),
    userAgent: getUserAgent(req.headers),
  }).catch(() => {});

  return NextResponse.json(expense, { status: 201 });
}
