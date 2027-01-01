import { PrismaClient, ServiceCategory } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 12;

function requireStrongEnv(name: string, minLength = 1): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required seed environment variable: ${name}`);
  }
  if (value.length < minLength) {
    throw new Error(`${name} must be at least ${minLength} characters long.`);
  }
  return value;
}

const services = [
  {
    name: "Sapphire FUE Hair Transplant",
    nameBn: "স্যাফায়ার এফইউই হেয়ার ট্রান্সপ্ল্যান্ট",
    slug: "sapphire-fue-hair-transplant",
    category: ServiceCategory.HAIR_TRANSPLANT,
    shortSummary: "Precision micro-channel graft placement designed for natural density and gentle healing.",
    shortSummaryBn: "প্রাকৃতিক ঘনত্ব ও দ্রুত আরোগ্যের জন্য সূক্ষ্ম স্যাফায়ার ব্লেড ভিত্তিক হেয়ার ট্রান্সপ্ল্যান্ট।",
    description: "Sapphire FUE uses ultra-fine sapphire blades to open recipient channels with minimal tissue trauma, supporting natural hairline direction and recovery.",
    descriptionBn: "স্যাফায়ার এফইউই পদ্ধতিতে অতি সূক্ষ্ম স্যাফায়ার ব্লেড ব্যবহার করে চ্যানেল তৈরি করা হয়, যা স্বাভাবিক হেয়ারলাইন ও আরামদায়ক রিকভারিতে সহায়তা করে।",
    coverImage: null,
    durationMinutes: 360,
    recoveryTime: "7-10 days",
    basePrice: "70.00",
    priceRangeLabel: "BDT 60 - 80 / graft (sample)",
    sortOrder: 1,
    faqs: [
      {
        question: "How long does recovery usually take?",
        answer: "Most patients return to light desk work within a few days, while visible scabs generally clear in 7 to 10 days.",
        questionBn: "রিকভারি হতে সাধারণত কতদিন সময় লাগে?",
        answerBn: "অধিকাংশ রোগী কয়েক দিনের মধ্যে হালকা কাজে ফিরতে পারেন এবং সাধারণত ৭ থেকে ১০ দিনের মধ্যে প্রাথমিক দাগ কমে যায়।",
      },
    ],
  },
  {
    name: "FUE Hair Transplant",
    nameBn: "এফইউই হেয়ার ট্রান্সপ্ল্যান্ট",
    slug: "fue-hair-transplant",
    category: ServiceCategory.HAIR_TRANSPLANT,
    shortSummary: "Individual follicular unit extraction with no linear strip scar.",
    shortSummaryBn: "কোনো লম্বা সেলাইয়ের দাগ ছাড়াই একক ফলিকল প্রতিস্থাপন পদ্ধতি।",
    description: "Follicular Unit Extraction carefully harvests individual grafts from the donor area and implants them into thinning zones according to natural growth angles.",
    descriptionBn: "ডোনার এলাকা থেকে এককভাবে চুলের ফলিকল সংগ্রহ করে স্বাভাবিক বৃদ্ধির দিক অনুযায়ী পাতলা স্থানে প্রতিস্থাপন করা হয়।",
    coverImage: null,
    durationMinutes: 300,
    recoveryTime: "7-10 days",
    basePrice: "60.00",
    priceRangeLabel: "BDT 50 - 70 / graft (sample)",
    sortOrder: 2,
    faqs: [],
  },
  {
    name: "DHI Hair Transplant",
    nameBn: "ডিএইচআই হেয়ার ট্রান্সপ্ল্যান্ট",
    slug: "dhi-hair-transplant",
    category: ServiceCategory.HAIR_TRANSPLANT,
    shortSummary: "Direct implanter-pen placement tailored for dense hairline work.",
    shortSummaryBn: "ঘন হেয়ারলাইনের জন্য সরাসরি ইমপ্ল্যান্টার পেন ব্যবহার করে প্রতিস্থাপন।",
    description: "Direct Hair Implantation places grafts straight into the scalp using a fine implanter pen, allowing controlled angle, depth, and direction.",
    descriptionBn: "সূক্ষ্ম ইমপ্ল্যান্টার পেনের মাধ্যমে কোণ, গভীরতা ও দিক নিয়ন্ত্রণ করে সরাসরি চুল প্রতিস্থাপন করা হয়।",
    coverImage: null,
    durationMinutes: 360,
    recoveryTime: "7-10 days",
    basePrice: "85.00",
    priceRangeLabel: "BDT 75 - 100 / graft (sample)",
    sortOrder: 3,
    faqs: [],
  },
  {
    name: "Hairline Correction",
    nameBn: "হেয়ারলাইন কারেকশন",
    slug: "hairline-correction",
    category: ServiceCategory.HAIR_TRANSPLANT,
    shortSummary: "Targeted framing and revision to soften receding or uneven hairlines.",
    shortSummaryBn: "অসামঞ্জস্যপূর্ণ বা পিছিয়ে যাওয়া হেয়ারলাইনকে স্বাভাবিক রূপ দেওয়ার চিকিৎসা।",
    description: "Customized hairline design focused on age-appropriate proportions, feathering single-hair grafts along the front edge for natural results.",
    descriptionBn: "বয়স ও মুখের গড়ন অনুযায়ী সামনের অংশে একক চুলের গ্রাফট বসিয়ে স্বাভাবিক হেয়ারলাইন তৈরি করা হয়।",
    coverImage: null,
    durationMinutes: 240,
    recoveryTime: "7 days",
    basePrice: "65.00",
    priceRangeLabel: "Consultation required",
    sortOrder: 4,
    faqs: [],
  },
  {
    name: "Female, Beard & Eyebrow Transplant",
    nameBn: "নারী, দাড়ি ও ভ্রু ট্রান্সপ্ল্যান্ট",
    slug: "female-beard-eyebrow-transplant",
    category: ServiceCategory.HAIR_TRANSPLANT,
    shortSummary: "Delicate restoration options tailored for diffuse thinning, beards, and brows.",
    shortSummaryBn: "নারীদের চুল পাতলা হওয়া, দাড়ি ও ভ্রুয়ের জন্য বিশেষায়িত সূক্ষ্ম প্রতিস্থাপন।",
    description: "Precision graft selection and angulation designed for female parting lines, beard patchiness, and natural eyebrow symmetry.",
    descriptionBn: "নারীদের সিঁথি পাতলা হওয়া, দাড়ির ফাঁকা অংশ ও ভ্রুয়ের স্বাভাবিক আকার ফিরিয়ে আনার জন্য বিশেষভাবে পরিচালিত।",
    coverImage: null,
    durationMinutes: 240,
    recoveryTime: "5-10 days",
    basePrice: "75.00",
    priceRangeLabel: "Consultation required",
    sortOrder: 5,
    faqs: [],
  },
  {
    name: "Hair PRP Therapy",
    nameBn: "হেয়ার পিআরপি থেরাপি",
    slug: "hair-prp-therapy",
    category: ServiceCategory.OTHER_TREATMENT,
    shortSummary: "Autologous platelet-rich plasma sessions supporting active hair follicles.",
    shortSummaryBn: "নিজের রক্ত থেকে প্রস্তুতকৃত প্লাজমা থেরাপির মাধ্যমে চুলের গোড়া মজবুত করা।",
    description: "A non-surgical in-clinic treatment concentrating platelets from your own blood to nourish hair roots and support hair-fall control over multi-session plans.",
    descriptionBn: "অস্ত্রোপচারবিহীন এই পদ্ধতিতে রোগীর নিজের রক্ত থেকে প্লাটিলেট সমৃদ্ধ প্লাজমা তৈরি করে স্ক্যাল্পে প্রয়োগ করা হয়।",
    coverImage: null,
    durationMinutes: 45,
    recoveryTime: "Same day",
    basePrice: "4500.00",
    priceRangeLabel: "BDT 4,500 / session (sample)",
    sortOrder: 6,
    faqs: [
      {
        question: "How many sessions are typically recommended?",
        answer: "Treatment plans commonly start with 4 to 6 sessions spaced roughly one month apart, adjusted by the doctor after evaluation.",
        questionBn: "সাধারণত কয়টি সেশন পরামর্শ দেওয়া হয়?",
        answerBn: "ডাক্তারের মূল্যায়নের পর সাধারণত প্রতি মাসে ১টি করে ৪ থেকে ৬টি সেশনের পরিকল্পনা করা হয়।",
      },
    ],
  },
  {
    name: "GFC PRP Therapy",
    nameBn: "জিএফসি পিআরপি থেরাপি",
    slug: "gfc-prp-therapy",
    category: ServiceCategory.OTHER_TREATMENT,
    shortSummary: "Growth Factor Concentrate protocol engineered for targeted scalp comfort.",
    shortSummaryBn: "গ্রোথ ফ্যাক্টর কনসেন্ট্রেট ভিত্তিক উন্নত নন-সার্জিক্যাল হেয়ার থেরাপি।",
    description: "Growth Factor Concentrate isolates acellular growth factors from your blood to deliver a standardized non-surgical scalp therapy.",
    descriptionBn: "রোগীর রক্ত থেকে আলাদা করা গ্রোথ ফ্যাক্টর ব্যবহার করে নিয়ন্ত্রিত ও আরামদায়ক নন-সার্জিক্যাল স্ক্যাল্প থেরাপি প্রদান করা হয়।",
    coverImage: null,
    durationMinutes: 45,
    recoveryTime: "Same day",
    basePrice: "7500.00",
    priceRangeLabel: "BDT 7,500 / session (sample)",
    sortOrder: 7,
    faqs: [],
  },
  {
    name: "Exosome Hair Therapy",
    nameBn: "এক্সোসোম হেয়ার থেরাপি",
    slug: "exosome-hair-therapy",
    category: ServiceCategory.OTHER_TREATMENT,
    shortSummary: "Advanced non-surgical scalp revitalization plan for thinning hair.",
    shortSummaryBn: "পাতলা হয়ে যাওয়া চুলের জন্য আধুনিক নন-সার্জিক্যাল স্ক্যাল্প রিভাইটালাইজেশন।",
    description: "A doctor-guided regenerative scalp session suitable for selected cases of early to moderate thinning, often combined with ongoing care plans.",
    descriptionBn: "প্রাথমিক বা মাঝারি চুল পাতলা হওয়ার ক্ষেত্রে ডাক্তারের পরামর্শ অনুযায়ী পরিচালিত আধুনিক স্ক্যাল্প কেয়ার পদ্ধতি।",
    coverImage: null,
    durationMinutes: 45,
    recoveryTime: "Same day",
    basePrice: "12000.00",
    priceRangeLabel: "Consultation required",
    sortOrder: 8,
    faqs: [],
  },
  {
    name: "Low-Level Laser Therapy",
    nameBn: "লো-লেভেল লেজার থেরাপি",
    slug: "low-level-laser-therapy",
    category: ServiceCategory.OTHER_TREATMENT,
    shortSummary: "Painless light-based scalp sessions supporting follicle circulation.",
    shortSummaryBn: "ব্যথামুক্ত আলোক থেরাপির মাধ্যমে স্ক্যাল্পে রক্ত সঞ্চালন বাড়ানো।",
    description: "Non-invasive red light therapy used alongside medical or PRP regimens to support scalp health with zero downtime.",
    descriptionBn: "কোনো বিশ্রাম ছাড়াই অন্যান্য চিকিৎসার পাশাপাশি স্ক্যাল্পের স্বাস্থ্য রক্ষায় ব্যবহৃত ব্যথামুক্ত রেড লাইট থেরাপি।",
    coverImage: null,
    durationMinutes: 30,
    recoveryTime: "No downtime",
    basePrice: "2000.00",
    priceRangeLabel: "BDT 2,000 / session (sample)",
    sortOrder: 9,
    faqs: [],
  },
];

async function main() {
  const doctorEmail = requireStrongEnv("SEED_DOCTOR_EMAIL").toLowerCase();
  const doctorName = requireStrongEnv("SEED_DOCTOR_NAME");
  const doctorPassword = requireStrongEnv("SEED_DOCTOR_PASSWORD", 12);

  const staffEmail = requireStrongEnv("SEED_STAFF_EMAIL").toLowerCase();
  const staffName = requireStrongEnv("SEED_STAFF_NAME");
  const staffPassword = requireStrongEnv("SEED_STAFF_PASSWORD", 12);

  if (doctorEmail === staffEmail) {
    throw new Error("SEED_DOCTOR_EMAIL and SEED_STAFF_EMAIL must be distinct.");
  }

  const [doctorHash, staffHash] = await Promise.all([
    bcrypt.hash(doctorPassword, BCRYPT_ROUNDS),
    bcrypt.hash(staffPassword, BCRYPT_ROUNDS),
  ]);

  await prisma.user.upsert({
    where: { email: doctorEmail },
    update: {},
    create: {
      name: doctorName,
      email: doctorEmail,
      passwordHash: doctorHash,
      role: "DOCTOR",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: staffEmail },
    update: {},
    create: {
      name: staffName,
      email: staffEmail,
      passwordHash: staffHash,
      role: "RECEPTIONIST",
      isActive: true,
    },
  });

  for (const service of services) {
    await prisma.service.upsert({
      where: { slug: service.slug },
      update: {},
      create: service,
    });
  }

  // Keep sample case unpublished and unconsented until real verified clinic photos + consent exist.
  const existingSampleCase = await prisma.beforeAfterCase.findFirst({
    where: { patientLabel: "[SAMPLE — Replace Before Publishing]" },
  });
  if (!existingSampleCase) {
    await prisma.beforeAfterCase.create({
      data: {
        treatmentType: "Sapphire FUE Hair Transplant",
        graftCount: "[Graft count]",
        patientLabel: "[SAMPLE — Replace Before Publishing]",
        hairLossStage: "Norwood III",
        beforeImage: null,
        duringImage: null,
        afterImage: null,
        timelineLabel: "After 6 Months",
        consentSigned: false,
        isPublished: false,
        sortOrder: 1,
      },
    });
  }

  const existingSampleAward = await prisma.award.findFirst({
    where: { title: "[SAMPLE — Replace With Verified Recognition]" },
  });
  if (!existingSampleAward) {
    await prisma.award.create({
      data: {
        title: "[SAMPLE — Replace With Verified Recognition]",
        organization: "[Organization Name]",
        year: null,
        imageUrl: null,
        isPublished: false,
        sortOrder: 1,
      },
    });
  }

  await prisma.blogPost.upsert({
    where: { slug: "preparing-for-a-hair-transplant-consultation" },
    update: {},
    create: {
      title: "How to Prepare for a Hair Restoration Consultation",
      titleBn: "হেয়ার রেস্টোরেশন কনসালটেশনের আগে কীভাবে প্রস্তুতি নেবেন",
      slug: "preparing-for-a-hair-transplant-consultation",
      excerpt: "A short checklist of medical history, current medications, and questions to bring to your first clinic visit.",
      excerptBn: "প্রথম ভিজিটের আগে চিকিৎসা ইতিহাস, চলমান ওষুধ ও প্রয়োজনীয় প্রশ্নের সংক্ষিপ্ত তালিকা।",
      content: "Bring a list of current medications, past scalp treatments, and any medical conditions or allergies. Clear photos taken over the past year can also help the doctor understand progression.",
      contentBn: "আপনার চলমান ওষুধ, পূর্ববর্তী চুলের চিকিৎসা এবং কোনো অ্যালার্জি বা শারীরিক সমস্যা থাকলে তার তালিকা সঙ্গে আনুন। আগের কিছু পরিষ্কার ছবি থাকলে চুল পড়ার ধরণ বুঝতে সুবিধা হয়।",
      coverImage: null,
      isPublished: false,
    },
  });

  await prisma.blogPost.upsert({
    where: { slug: "understanding-prp-session-spacing" },
    update: {},
    create: {
      title: "Understanding PRP Therapy Session Spacing",
      titleBn: "পিআরপি থেরাপির সেশনের মধ্যবর্তী সময়সীমা বোঝা",
      slug: "understanding-prp-session-spacing",
      excerpt: "Why multi-session PRP plans are spaced weeks apart and how progress is reviewed over time.",
      excerptBn: "কেন পিআরপি থেরাপির সেশনগুলো নির্দিষ্ট বিরতিতে করা হয় এবং কীভাবে অগ্রগতি পর্যবেক্ষণ করা হয়।",
      content: "Hair follicles move through slow growth cycles. Your doctor schedules PRP sessions and follow-up reviews around these cycles so response can be evaluated safely and consistently.",
      contentBn: "চুলের ফলিকল একটি ধীর বৃদ্ধির চক্র অনুসরণ করে। এই চক্র অনুযায়ী ডাক্তার সেশন ও ফলো-আপের সময় নির্ধারণ করেন যাতে ফলাফল নিরাপদে পর্যালোচনা করা যায়।",
      coverImage: null,
      isPublished: false,
    },
  });

  console.log("Seed completed: users, 9 services, unpublished sample case/award, and 2 draft blog posts.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
