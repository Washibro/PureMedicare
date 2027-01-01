import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { CLINIC } from "./clinic";
import { buildPatientPortalUrl, renderQrDataUrl } from "./qr";

export interface PrescriptionMedication {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface PrescriptionPdfInput {
  patientName: string;
  patientCode: string;
  qrToken: string;
  prescriptionId: string;
  createdAt: Date;
  diagnosis?: string | null;
  advice?: string | null;
  medications: PrescriptionMedication[];
}

// English-only branded PDF prescription with embedded patient QR code.
export async function generatePrescriptionPdfBytes(
  input: PrescriptionPdfInput,
): Promise<Uint8Array> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const portalUrl = buildPatientPortalUrl(input.qrToken);
  const qrDataUrl = await renderQrDataUrl(portalUrl, 220);

  // Header band
  doc.setFillColor(19, 41, 75);
  doc.rect(0, 0, 210, 32, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(CLINIC.name, 14, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(CLINIC.address, 14, 21);
  doc.text(`Hours: ${CLINIC.hours}  |  Phone: ${CLINIC.phone}`, 14, 26);

  // Embedded patient QR top-right
  doc.setFillColor(255, 255, 255);
  doc.rect(172, 4, 24, 24, "F");
  doc.addImage(qrDataUrl, "PNG", 173, 5, 22, 22);

  // Patient metadata
  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Prescription Summary", 14, 44);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`Patient: ${input.patientName}`, 14, 52);
  doc.text(`Patient ID: ${input.patientCode}`, 14, 58);
  doc.text(`Date: ${input.createdAt.toISOString().slice(0, 10)}`, 140, 52);
  doc.text(`Ref: ${input.prescriptionId.slice(0, 10)}`, 140, 58);

  let nextY = 66;
  if (input.diagnosis) {
    doc.setFont("helvetica", "bold");
    doc.text("Diagnosis:", 14, nextY);
    doc.setFont("helvetica", "normal");
    doc.text(doc.splitTextToSize(input.diagnosis, 155), 38, nextY);
    nextY += 10;
  }

  autoTable(doc, {
    startY: nextY,
    head: [["Medicine", "Dosage", "Frequency", "Duration", "Instructions"]],
    body: input.medications.map((m) => [
      m.name,
      m.dosage,
      m.frequency,
      m.duration,
      m.instructions ?? "-",
    ]),
    styles: {
      fontSize: 9,
      cellPadding: 3,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [19, 41, 75],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [253, 250, 246],
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? nextY + 30;

  if (input.advice) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text("Advice:", 14, finalY + 12);
    doc.setFont("helvetica", "normal");
    doc.text(doc.splitTextToSize(input.advice, 180), 14, finalY + 18);
  }

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "Scan the QR code above and verify the last 4 digits of your registered phone number to check your record.",
    14,
    284,
  );

  return new Uint8Array(doc.output("arraybuffer"));
}
