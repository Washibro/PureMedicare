import { z } from "zod";
import { SCALP_STAGES, TIME_SLOTS, parseDateOnlyUtc } from "./clinic";

const phoneSchema = z
  .string()
  .trim()
  .min(8, "Enter a valid phone number")
  .max(24, "Phone number is too long")
  .refine((v) => v.replace(/\D/g, "").length >= 8 && v.replace(/\D/g, "").length <= 15, {
    message: "Enter 8 to 15 digits",
  });

export const bookingSchema = z.object({
  serviceSlug: z.string().trim().min(2).max(120),
  appointmentDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date")
    .refine((v) => parseDateOnlyUtc(v) !== null, "Pick a valid calendar date"),
  timeSlot: z.enum(TIME_SLOTS),
  guestName: z.string().trim().min(2, "Enter your full name").max(120),
  guestPhone: phoneSchema,
  guestAddress: z.string().trim().max(240).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export type BookingInput = z.infer<typeof bookingSchema>;

const allowedStageIds = SCALP_STAGES.map((s) => s.id) as [string, ...string[]];

export const assessmentSchema = z
  .object({
    gender: z.enum(["MALE", "FEMALE"]),
    selectedStage: z.enum(allowedStageIds),
    fullName: z.string().trim().min(2, "Enter your full name").max(120),
    phone: phoneSchema,
    isNrb: z.boolean().default(false),
    notes: z.string().trim().max(500).optional().or(z.literal("")),
    photoKeys: z.array(z.string().trim().min(10).max(200)).max(3).default([]),
    consentGiven: z.boolean().default(false),
  })
  .refine((data) => data.photoKeys.length === 0 || data.consentGiven, {
    message: "Consent is required before submitting scalp photos",
    path: ["consentGiven"],
  });

export type AssessmentInput = z.infer<typeof assessmentSchema>;

export const assessmentPresignSchema = z.object({
  contentType: z.enum(["image/webp", "image/jpeg", "image/png"]),
  sizeBytes: z.number().int().positive().max(2 * 1024 * 1024),
});

export const qrUnlockSchema = z.object({
  last4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Enter the last 4 digits of your registered phone number"),
});
