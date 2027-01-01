import { z } from "zod";
import { TIME_SLOTS, parseDateOnlyUtc } from "./clinic";

export function parsePagination(searchParams: URLSearchParams) {
  const rawPage = Number(searchParams.get("page") ?? "1");
  const rawLimit = Number(searchParams.get("limit") ?? "25");
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
    : 25;
  const search = (searchParams.get("search") ?? "").trim().slice(0, 100);
  return { page, limit, skip: (page - 1) * limit, search };
}

export function sanitizeCallbackUrl(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  // Allow only relative same-origin paths (blocks //evil.com, https://evil.com, javascript:, etc.).
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

const phoneSchema = z
  .string()
  .trim()
  .min(8, "Enter a valid phone number")
  .max(24, "Phone number is too long")
  .refine((v) => v.replace(/\D/g, "").length >= 8 && v.replace(/\D/g, "").length <= 15, {
    message: "Enter 8 to 15 digits",
  });

export const createPatientSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  age: z.coerce.number().int().min(0).max(130).optional().nullable(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional().nullable(),
  address: z.string().trim().max(240).optional().or(z.literal("")),
  allergies: z.string().trim().max(500).optional().or(z.literal("")),
  medicalHistory: z.string().trim().max(1500).optional().or(z.literal("")),
  hairLossStage: z.string().trim().max(60).optional().or(z.literal("")),
});

export const updatePatientSchema = createPatientSchema.partial();

export const createAppointmentDashboardSchema = z.object({
  patientId: z.string().trim().max(64).optional().nullable(),
  guestName: z.string().trim().min(2).max(120).optional().or(z.literal("")),
  guestPhone: z.string().trim().max(24).optional().or(z.literal("")),
  guestAddress: z.string().trim().max(240).optional().or(z.literal("")),
  serviceName: z.string().trim().min(2).max(120),
  appointmentDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((v) => parseDateOnlyUtc(v) !== null, "Invalid calendar date"),
  timeSlot: z.enum(TIME_SLOTS),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
}).refine((d) => Boolean(d.patientId) || (Boolean(d.guestName) && Boolean(d.guestPhone)), {
  message: "Select an existing patient or enter guest name and phone",
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]),
  notes: z.string().trim().max(500).optional(),
});

export const updateLeadSchema = z.object({
  status: z.enum(["NEW", "CONTACTED", "CONVERTED", "ARCHIVED"]).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const createPackageSchema = z.object({
  packageName: z.string().trim().min(2).max(120),
  totalSessions: z.coerce.number().int().min(1).max(100),
  nextDueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((v) => parseDateOnlyUtc(v) !== null, "Invalid date")
    .optional()
    .or(z.literal("")),
});

export const logSessionSchema = z.object({
  clinicalNotes: z.string().trim().max(1000).optional().or(z.literal("")),
  nextDueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((v) => parseDateOnlyUtc(v) !== null, "Invalid date")
    .optional()
    .or(z.literal("")),
});

export const createProgressPhotoSchema = z.object({
  imageKey: z.string().trim().min(10).max(200),
  stageLabel: z.string().trim().min(1).max(60),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const createPrescriptionSchema = z.object({
  diagnosis: z.string().trim().max(300).optional().or(z.literal("")),
  advice: z.string().trim().max(1000).optional().or(z.literal("")),
  medications: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        dosage: z.string().trim().min(1).max(60),
        frequency: z.string().trim().min(1).max(80),
        duration: z.string().trim().min(1).max(60),
        instructions: z.string().trim().max(200).optional().or(z.literal("")),
      }),
    )
    .min(1, "Add at least one medication")
    .max(25),
});

export const dashboardPresignSchema = z.object({
  folder: z.enum(["progress-photos", "gallery", "awards", "blog", "services"]),
  contentType: z.enum(["image/webp", "image/jpeg", "image/png"]),
  sizeBytes: z.number().int().positive().max(2 * 1024 * 1024),
});
