import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, hasPermission, requirePermission } from "@/lib/rbac";
import { createInventorySchema } from "@/lib/validation-step6";

export async function GET(req: Request) {
  const auth = await requirePermission("INVENTORY_VIEW_AND_USE", req);
  if (!auth.ok) return auth.response;

  const canManage = hasPermission(auth.user.role, "INVENTORY_MANAGE");
  const items = await prisma.inventoryItem.findMany({
    orderBy: [{ quantity: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({
    canManage,
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      sku: i.sku,
      category: i.category,
      quantity: i.quantity,
      lowStockThreshold: i.lowStockThreshold,
      unitCost: canManage ? i.unitCost.toString() : null,
      updatedAt: i.updatedAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;

  const auth = await requirePermission("INVENTORY_MANAGE", req);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createInventorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  try {
    const item = await prisma.inventoryItem.create({
      data: {
        name: parsed.data.name,
        sku: parsed.data.sku || null,
        category: parsed.data.category,
        quantity: parsed.data.quantity,
        lowStockThreshold: parsed.data.lowStockThreshold,
        unitCost: parsed.data.unitCost.toFixed(2),
      },
    });
    return NextResponse.json(
      { ...item, unitCost: item.unitCost.toString() },
      { status: 201 },
    );
  } catch (err) {
    if ((err as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "SKU already exists" }, { status: 409 });
    }
    throw err;
  }
}
