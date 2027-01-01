import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, hasPermission, requirePermission } from "@/lib/rbac";
import { updateInventorySchema } from "@/lib/validation-step6";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("INVENTORY_VIEW_AND_USE", req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updateInventorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const canManage = hasPermission(auth.user.role, "INVENTORY_MANAGE");
  const touchesMeta =
    parsed.data.name !== undefined ||
    parsed.data.sku !== undefined ||
    parsed.data.category !== undefined ||
    parsed.data.lowStockThreshold !== undefined ||
    parsed.data.unitCost !== undefined ||
    parsed.data.quantity !== undefined;

  if (touchesMeta && !canManage) {
    return NextResponse.json(
      { error: "Staff can only log usage adjustments via quantityDelta." },
      { status: 403 },
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.inventoryItem.findUnique({ where: { id } });
    if (!existing) return { error: "Item not found", status: 404 as const };

    let nextQuantity = existing.quantity;
    if (parsed.data.quantityDelta !== undefined) {
      nextQuantity = existing.quantity + parsed.data.quantityDelta;
    } else if (canManage && parsed.data.quantity !== undefined) {
      nextQuantity = parsed.data.quantity;
    }

    if (nextQuantity < 0) {
      return { error: "Quantity cannot go below zero", status: 409 as const };
    }

    const updated = await tx.inventoryItem.update({
      where: { id },
      data: {
        quantity: nextQuantity,
        ...(canManage && parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(canManage && parsed.data.sku !== undefined ? { sku: parsed.data.sku || null } : {}),
        ...(canManage && parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
        ...(canManage && parsed.data.lowStockThreshold !== undefined
          ? { lowStockThreshold: parsed.data.lowStockThreshold }
          : {}),
        ...(canManage && parsed.data.unitCost !== undefined
          ? { unitCost: parsed.data.unitCost.toFixed(2) }
          : {}),
      },
    });
    return {
      item: { ...updated, unitCost: canManage ? updated.unitCost.toString() : null },
      status: 200 as const,
    };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result.item);
}
