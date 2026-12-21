import { z } from "zod";
import { listModelIds } from "@/data/catalog";
import { createWorkloadSchema } from "@/features/workload/schema";

export const LEAD_INTENTS = ["report", "call", "price_alert"] as const;
export type LeadIntent = (typeof LEAD_INTENTS)[number];

export const LEAD_ROLES = [
  "founder",
  "eng_lead",
  "engineer",
  "product",
  "other",
] as const;
export type LeadRole = (typeof LEAD_ROLES)[number];

export const LEAD_SPEND_BANDS = [
  "under_1k",
  "1k_5k",
  "5k_20k",
  "20k_100k",
  "over_100k",
] as const;
export type LeadSpendBand = (typeof LEAD_SPEND_BANDS)[number];

export const EMAIL_STATUSES = [
  "pending",
  "sent",
  "failed",
  "skipped",
] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];

export const ROLE_LABELS: Record<LeadRole, string> = {
  founder: "Founder / Executive",
  eng_lead: "Engineering Lead / Manager",
  engineer: "Software / ML Engineer",
  product: "Product Manager",
  other: "Other",
};

export const SPEND_BAND_LABELS: Record<LeadSpendBand, string> = {
  under_1k: "Under $1,000 / mo",
  "1k_5k": "$1,000 – $5,000 / mo",
  "5k_20k": "$5,000 – $20,000 / mo",
  "20k_100k": "$20,000 – $100,000 / mo",
  over_100k: "Over $100,000 / mo",
};

const PUBLIC_ID_RE = /^[A-Za-z0-9_-]{16,40}$/;

export const leadRequestSchema = z
  .strictObject({
    submissionId: z.string().uuid("Invalid submission ID."),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, "Email address is too long.")
      .email("Please enter a valid email address."),
    company: z
      .string()
      .trim()
      .max(100, "Company name must be at most 100 characters.")
      .optional(),
    role: z.enum(LEAD_ROLES).optional(),
    spendBand: z.enum(LEAD_SPEND_BANDS).optional(),
    intent: z.enum(LEAD_INTENTS),
    reportId: z
      .string()
      .trim()
      .regex(PUBLIC_ID_RE, "Invalid report identifier.")
      .optional(),
    lines: createWorkloadSchema(listModelIds()).optional(),
    website: z.string().max(200).optional(),
  })
  .superRefine((data, ctx) => {
    const hasHoneypot = Boolean(data.website && data.website.trim().length > 0);
    if (hasHoneypot) {
      return;
    }
    const hasReportId = Boolean(data.reportId);
    const hasLines = Boolean(data.lines && data.lines.length > 0);
    if (hasReportId === hasLines) {
      ctx.addIssue({
        code: "custom",
        path: ["reportId"],
        message: "Provide either a saved reportId or workload lines, not both.",
      });
    }
  });

export type LeadRequest = z.infer<typeof leadRequestSchema>;
