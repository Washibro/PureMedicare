import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/rbac";
import { getClientIp, getUserAgent, writeAuditLog } from "@/lib/security";
import { buildSafeCsv, neutralizeSpreadsheetCell } from "@/lib/spreadsheet";
import { monthParamSchema } from "@/lib/validation-step6";

export async function GET(req: Request) {
  // Strictly DOCTOR only; formula-injection neutralized; audit-logged.
  const auth = await requirePermission("FINANCE_EXPORT", req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const parsedMonth = monthParamSchema.safeParse(url.searchParams.get("month") ?? defaultMonth);
  const month = parsedMonth.success ? parsedMonth.data : defaultMonth;
  const [y, m] = month.split("-").map(Number);
  const start = new Date(Date.UTC(y!, m! - 1, 1));
  const end = new Date(Date.UTC(y!, m!, 1));

  const [payments, expenses] = await Promise.all([
    prisma.payment.findMany({
      where: {
        paidAt: { gte: start, lt: end },
        invoice: { status: { notIn: ["VOID", "REFUNDED"] } },
      },
      orderBy: { paidAt: "asc" },
      include: {
        invoice: {
          select: {
            invoiceNumber: true,
            patient: { select: { patientCode: true, fullName: true } },
          },
        },
      },
    }),
    prisma.expense.findMany({
      where: { expenseDate: { gte: start, lt: end } },
      orderBy: { expenseDate: "asc" },
    }),
  ]);

  await writeAuditLog({
    userId: auth.user.userId,
    actorRole: auth.user.role,
    action: "FINANCE_EXPORTED",
    entityType: "FinanceLedger",
    entityId: month,
    details: `Exported ${month} ledger as ${format.toUpperCase()} (${payments.length} payments, ${expenses.length} expenses)`,
    ipAddress: getClientIp(req.headers),
    userAgent: getUserAgent(req.headers),
  }).catch(() => {});

  const headers = ["Type", "Date", "Category / Method", "Reference", "Party / Title", "Amount (BDT)"];
  const rows: (string | number)[][] = [
    ...payments.map((p) => [
      "INCOME",
      p.paidAt.toISOString().slice(0, 10),
      p.method,
      p.invoice.invoiceNumber,
      `${p.invoice.patient.patientCode} ${p.invoice.patient.fullName}`,
      Number(p.amount),
    ]),
    ...expenses.map((e) => [
      "EXPENSE",
      e.expenseDate.toISOString().slice(0, 10),
      e.category,
      e.notes ?? "",
      e.title,
      -Number(e.amount),
    ]),
  ];

  if (format === "csv") {
    const csv = buildSafeCsv(headers, rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="pure-medicare-ledger-${month}.csv"`,
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(`Ledger ${month}`);
  sheet.addRow(headers.map((h) => neutralizeSpreadsheetCell(h)));
  for (const row of rows) {
    sheet.addRow(
      row.map((cell) => (typeof cell === "number" ? cell : neutralizeSpreadsheetCell(cell))),
    );
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="pure-medicare-ledger-${month}.xlsx"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
