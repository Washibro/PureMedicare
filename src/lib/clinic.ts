// Safe public clinic metadata resolved from NEXT_PUBLIC_* environment variables.
export const CLINIC = {
  name: process.env.NEXT_PUBLIC_CLINIC_NAME ?? "Pure Medicare",
  address:
    process.env.NEXT_PUBLIC_CLINIC_ADDRESS ??
    "Mirpur 2, Amtola, 60 Feet, Dhaka, Bangladesh",
  mapUrl:
    process.env.NEXT_PUBLIC_CLINIC_MAP_URL ??
    "https://maps.google.com/?q=Mirpur+2+Amtola+60+Feet+Dhaka",
  phone: process.env.NEXT_PUBLIC_CLINIC_PHONE ?? "+8801XXXXXXXXX",
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "8801XXXXXXXXX").replace(/\D/g, ""),
  hours: process.env.NEXT_PUBLIC_CLINIC_HOURS ?? "11:00 AM to 8:00 PM",
} as const;

export const isPlaceholderPhone = CLINIC.phone.includes("X");

export function getTelHref(): string {
  const cleaned = CLINIC.phone.replace(/[^\d+]/g, "");
  return `tel:${cleaned}`;
}

export function getWhatsAppHref(message: string): string {
  return `https://wa.me/${CLINIC.whatsapp}?text=${encodeURIComponent(message)}`;
}

// Single source of truth for allowed booking slots (11:00 AM to 7:30 PM).
export const TIME_SLOTS = [
  "11:00 AM",
  "11:30 AM",
  "12:00 PM",
  "12:30 PM",
  "02:00 PM",
  "02:30 PM",
  "03:00 PM",
  "03:30 PM",
  "04:00 PM",
  "04:30 PM",
  "05:00 PM",
  "05:30 PM",
  "06:00 PM",
  "06:30 PM",
  "07:00 PM",
  "07:30 PM",
] as const;

export type TimeSlot = (typeof TIME_SLOTS)[number];

export interface ScalpStageOption {
  id: string;
  gender: "MALE" | "FEMALE";
  label: string;
  labelBn: string;
  summary: string;
  summaryBn: string;
  estimate: string;
}

export const SCALP_STAGES: readonly ScalpStageOption[] = [
  {
    id: "Norwood I",
    gender: "MALE",
    label: "Norwood I",
    labelBn: "নরউড ১",
    summary: "Minimal or no hairline recession",
    summaryBn: "হেয়ারলাইনে তেমন কোনো পরিবর্তন নেই",
    estimate: "Medical evaluation / 3-4 PRP sessions",
  },
  {
    id: "Norwood II",
    gender: "MALE",
    label: "Norwood II",
    labelBn: "নরউড ২",
    summary: "Mild recession around the temples",
    summaryBn: "দুই কপালের পাশে হালকা চুল পিছিয়ে যাওয়া",
    estimate: "4-6 PRP sessions or 1,200 - 1,800 grafts",
  },
  {
    id: "Norwood III",
    gender: "MALE",
    label: "Norwood III",
    labelBn: "নরউড ৩",
    summary: "Noticeable M-shaped hairline recession",
    summaryBn: "সামনে স্পষ্ট M-আকৃতির হেয়ারলাইন recession",
    estimate: "2,200 - 3,000 grafts",
  },
  {
    id: "Norwood IV",
    gender: "MALE",
    label: "Norwood IV",
    labelBn: "নরউড ৪",
    summary: "Deeper front recession with crown thinning",
    summaryBn: "সামনে গভীর ফাঁকা ও মাথার তালুতে পাতলা হওয়া",
    estimate: "3,000 - 4,000 grafts",
  },
  {
    id: "Norwood V-VI",
    gender: "MALE",
    label: "Norwood V-VI",
    labelBn: "নরউড ৫-৬",
    summary: "Broad frontal and crown thinning",
    summaryBn: "সামনে ও তালুর বড় অংশে চুল পাতলা বা শূন্য",
    estimate: "4,000 - 5,500 grafts (staged review)",
  },
  {
    id: "Ludwig I",
    gender: "FEMALE",
    label: "Ludwig I",
    labelBn: "লুডউইগ ১",
    summary: "Mild widening along the central part",
    summaryBn: "মাঝের সিঁথিতে হালকা প্রশস্ততা",
    estimate: "4-6 PRP or GFC PRP sessions",
  },
  {
    id: "Ludwig II",
    gender: "FEMALE",
    label: "Ludwig II",
    labelBn: "লুডউইগ ২",
    summary: "Moderate thinning across the crown",
    summaryBn: "মাথার উপরের অংশে মাঝারি চুল পাতলা হওয়া",
    estimate: "6 PRP/GFC sessions or targeted evaluation",
  },
  {
    id: "Ludwig III",
    gender: "FEMALE",
    label: "Ludwig III",
    labelBn: "লুডউইগ ৩",
    summary: "Advanced diffuse thinning on the scalp top",
    summaryBn: "উপরের স্ক্যাল্পে বিস্তৃত চুল পাতলা হওয়া",
    estimate: "Doctor consultation required",
  },
];

export const STAGE_ESTIMATE_MAP = new Map<string, string>(
  SCALP_STAGES.map((s) => [s.id, s.estimate]),
);

// Convert YYYY-MM-DD to UTC midnight Date for pure @db.Date storage.
export function parseDateOnlyUtc(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  if (parsed.toISOString().slice(0, 10) !== dateStr) return null;
  return parsed;
}

export function formatDateOnlyUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function buildActiveSlotKey(dateStr: string, timeSlot: string): string {
  return `${dateStr}|${timeSlot}`;
}
