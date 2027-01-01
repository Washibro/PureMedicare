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

// English-only printable Patient QR ID Card (landscape CR80-proportioned card centered on A4/card PDF).
export async function generatePatientIdCardPdfBytes(input: {
  patientName: string;
  patientCode: string;
  qrToken: string;
}): Promise<Uint8Array> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: [85.6, 54] });
  const portalUrl = buildPatientPortalUrl(input.qrToken);
  const qrDataUrl = await renderQrDataUrl(portalUrl, 320);

  // Navy header bar
  doc.setFillColor(19, 41, 75);
  doc.rect(0, 0, 85.6, 13, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(CLINIC.name, 4.5, 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.2);
  doc.text("Mirpur 2, Amtola, 60 Feet, Dhaka", 4.5, 10);

  // Patient details (left)
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(5.8);
  doc.text("PATIENT ID CARD", 4.5, 19);

  doc.setTextColor(19, 41, 75);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  const wrappedName = doc.splitTextToSize(input.patientName, 44);
  doc.text(wrappedName.slice(0, 2), 4.5, 24.5);

  doc.setFont("courier", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(166, 72, 39);
  doc.text(input.patientCode, 4.5, 36);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Scan QR + enter last 4 digits of", 4.5, 43);
  doc.text("your phone number to check records.", 4.5, 46.2);
  doc.text(`Call: ${CLINIC.phone}`, 4.5, 50.2);

  // QR block (right)
  doc.setDrawColor(226, 232, 240);
  doc.rect(53, 17, 28, 28);
  doc.addImage(qrDataUrl, "PNG", 54, 18, 26, 26);

  doc.setFontSize(5);
  doc.setTextColor(100, 116, 139);
  doc.text("Keep card private", 67, 48.5, { align: "center" });

  return new Uint8Array(doc.output("arraybuffer"));
}
