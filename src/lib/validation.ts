import { z } from "zod";
import { isValidPhone, normalizePhone } from "./phone";

const phone = z
  .string()
  .trim()
  .refine(isValidPhone, "Enter a valid phone number with country code (7-15 digits)")
  .transform(normalizePhone);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => value || null);

export const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(128);

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, "Username must be at least 3 characters")
      .max(30)
      .regex(/^[a-z0-9_.-]+$/, "Username may only contain letters, numbers, dots, dashes and underscores"),
    email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(1, "Email or username is required").max(100),
  password: z.string().min(1, "Password is required").max(128),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const deviceCreateSchema = z.object({
  name: z.string().trim().min(1, "Device name is required").max(60),
});

export const deviceUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  warnTemplate: optionalText(1000),
  blockTemplate: optionalText(1000),
});

export const deviceControlSchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["connect", "restart", "disconnect", "logout"]) }),
  z.object({ action: z.literal("pair"), phoneNumber: phone }),
]);

export const blocklistSchema = z.object({
  phoneNumber: phone,
  contactName: optionalText(100),
  reason: optionalText(255),
  isExcluded: z.boolean().optional().default(false),
});

export const blocklistUpdateSchema = z.object({
  isExcluded: z.boolean(),
});

export const blockedWordSchema = z
  .object({
    word: z.string().trim().min(1, "Word is required").max(255),
    exactMatch: z.boolean().default(false),
    caseSensitive: z.boolean().default(false),
    action: z.enum(["block", "warn", "replace"]).default("block"),
    replacementText: optionalText(255),
  })
  .transform((data) => ({ ...data, replacementText: data.action === "replace" ? data.replacementText : null }));

export const blockedWordUpdateSchema = z.object({
  word: z.string().trim().min(1).max(255).optional(),
  exactMatch: z.boolean().optional(),
  caseSensitive: z.boolean().optional(),
  action: z.enum(["block", "warn", "replace"]).optional(),
  replacementText: optionalText(255),
});

export const filterTestSchema = z.object({
  text: z.string().min(1, "Enter a message to test").max(4000),
});

export const sendMessageSchema = z.object({
  to: phone,
  message: z.string().trim().min(1, "Message is required").max(4096),
});

export const settingsSchema = z
  .object({
    maxDevicesPerUser: z.number().int().min(1).max(50),
    registrationOpen: z.boolean(),
    messageLogging: z.boolean(),
    logRetentionDays: z.number().int().min(1).max(3650),
    warnTemplate: z.string().trim().min(1).max(1000),
    blockTemplate: z.string().trim().min(1).max(1000),
  })
  .partial();

export const adminUserUpdateSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.enum(["user", "admin", "super_admin"]).optional(),
});

export const templateSchema = z.object({
  name: z.string().trim().min(1, "Template name is required").max(80),
  body: z.string().trim().min(1, "Template body is required").max(4096),
});

export const scheduleSchema = z.object({
  deviceId: z.string().uuid("Choose a device"),
  phoneNumber: phone,
  body: z.string().trim().min(1, "Message is required").max(4096),
  scheduledAt: z.string().min(1, "Choose a date and time"),
  templateId: z.string().uuid().optional().nullable(),
});

export const notificationReadSchema = z.object({
  ids: z.array(z.string().uuid()).optional(),
  all: z.boolean().optional(),
});

export const onboardingSchema = z.object({
  dismissed: z.boolean(),
});

export const blocklistImportSchema = z.object({
  csv: z.string().min(1, "Paste or upload a CSV").max(400_000, "CSV is too large"),
  isExcluded: z.boolean().optional().default(false),
  commit: z.boolean().optional().default(false),
});

export const blocklistBulkDeleteSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, "Select at least one contact"),
});

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}
