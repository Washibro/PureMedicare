import type { Gender, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { generatePatientQrToken } from "./qr";

async function computeNextPatientNumber(tx: Prisma.TransactionClient): Promise<number> {
  const latest = await tx.patient.findFirst({
    where: { patientCode: { startsWith: "PM-" } },
    orderBy: { createdAt: "desc" },
    select: { patientCode: true },
  });
  if (!latest) return 1001;
  const match = latest.patientCode.match(/^PM-(\d+)$/);
  const num = match?.[1] ? Number(match[1]) : 1000;
  return Number.isFinite(num) && num >= 1000 ? num + 1 : 1001;
}

export async function createPatientRecord(
  data: {
    fullName: string;
    phone: string;
    email?: string | null;
    age?: number | null;
    gender?: Gender | null;
    address?: string | null;
    allergies?: string | null;
    medicalHistory?: string | null;
    hairLossStage?: string | null;
  },
  existingTx?: Prisma.TransactionClient,
) {
  const run = async (tx: Prisma.TransactionClient) => {
    let nextNum = await computeNextPatientNumber(tx);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const patientCode = `PM-${nextNum + attempt}`;
      try {
        return await tx.patient.create({
          data: {
            patientCode,
            qrToken: generatePatientQrToken(),
            fullName: data.fullName,
            phone: data.phone,
            email: data.email || null,
            age: data.age ?? null,
            gender: data.gender ?? null,
            address: data.address || null,
            allergies: data.allergies || null,
            medicalHistory: data.medicalHistory || null,
            hairLossStage: data.hairLossStage || null,
          },
        });
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code === "P2002" && attempt < 4) continue;
        throw err;
      }
    }
    throw new Error("Could not allocate unique patient code.");
  };

  return existingTx ? run(existingTx) : prisma.$transaction(run);
}
