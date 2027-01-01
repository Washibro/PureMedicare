import { z } from "zod";
import { parseDateOnlyUtc } from "./clinic";

const positiveMoney = z.coerce
  .number()
  .finite()
  .positive("Amount must be greater than zero")
  .max(50_000_000)
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
    message: "Use at most 2 decimal places",
  });

const nonNegativeMoney = z.coerce
  .number()
  .finite()
  .min(0)
  .max(50_000_000)
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
    message: "Use at most 2 decimal places",
  });

export const monthParamSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM format");

export const createExpenseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.enum([
    "RENT",
    "SALARY",
    "UTILITIES",
    "MARKETING",
    "CONSUMABLES",
    "EQUIPMENT",
    "OTHER",
  ]),
  amount: positiveMoney,
  expenseDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((v) => parseDateOnlyUtc(v) !== null, "Invalid date")
    .optional(),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const createInventorySchema = z.object({
  name: z.string().trim().min(2).max(140),
  sku: z.string().trim().max(64).optional().or(z.literal("")),
  category: z.enum(["CONSUMABLE", "RETAIL"]),
  quantity: z.coerce.number().int().min(0).max(1_000_000),
  lowStockThreshold: z.coerce.number().int().min(0).max(100_000).default(10),
  unitCost: nonNegativeMoney,
});

export const updateInventorySchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  sku: z.string().trim().max(64).optional().or(z.literal("")),
  category: z.enum(["CONSUMABLE", "RETAIL"]).optional(),
  quantity: z.coerce.number().int().min(0).max(1_000_000).optional(),
  quantityDelta: z.coerce.number().int().min(-1000).max(1000).optional(),
  lowStockThreshold: z.coerce.number().int().min(0).max(100_000).optional(),
  unitCost: nonNegativeMoney.optional(),
});

const optionalPublicUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || v.startsWith("https://"), {
    message: "Image URL must start with https://",
  })
  .optional()
  .or(z.literal(""));

export const cmsCaseSchema = z
  .object({
    treatmentType: z.string().trim().min(2).max(120),
    graftCount: z.string().trim().max(60).optional().or(z.literal("")),
    patientLabel: z.string().trim().max(120).optional().or(z.literal("")),
    hairLossStage: z.string().trim().max(60).optional().or(z.literal("")),
    beforeImage: optionalPublicUrl,
    duringImage: optionalPublicUrl,
    afterImage: optionalPublicUrl,
    timelineLabel: z.string().trim().min(2).max(80),
    consentSigned: z.boolean().default(false),
    isPublished: z.boolean().default(false),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  })
  .refine((d) => !d.isPublished || d.consentSigned, {
    message: "Signed consent is required before publishing a case.",
    path: ["consentSigned"],
  });

export const cmsAwardSchema = z.object({
  title: z.string().trim().min(2).max(160),
  organization: z.string().trim().min(2).max(160),
  year: z.string().trim().max(12).optional().or(z.literal("")),
  imageUrl: optionalPublicUrl,
  isPublished: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export const cmsBlogSchema = z.object({
  title: z.string().trim().min(2).max(200),
  titleBn: z.string().trim().max(240).optional().or(z.literal("")),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(160)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens"),
  excerpt: z.string().trim().min(5).max(500),
  excerptBn: z.string().trim().max(600).optional().or(z.literal("")),
  content: z.string().trim().min(10).max(25_000),
  contentBn: z.string().trim().max(30_000).optional().or(z.literal("")),
  coverImage: optionalPublicUrl,
  isPublished: z.boolean().default(false),
});

export const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(12, "Password must be at least 12 characters").max(128),
  role: z.enum(["DOCTOR", "RECEPTIONIST"]).default("RECEPTIONIST"),
});

export const updateStaffSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(["DOCTOR", "RECEPTIONIST"]).optional(),
  newPassword: z.string().min(12, "Password must be at least 12 characters").max(128).optional(),
});

export const importPatientRowSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .min(8)
    .max(24)
    .refine((v) => v.replace(/\D/g, "").length >= 8 && v.replace(/\D/g, "").length <= 15),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  age: z.coerce.number().int().min(0).max(130).optional().nullable(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional().nullable(),
  address: z.string().trim().max(240).optional().or(z.literal("")),
  hairLossStage: z.string().trim().max(60).optional().or(z.literal("")),
});
