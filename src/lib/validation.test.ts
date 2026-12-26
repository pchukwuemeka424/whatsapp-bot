import { describe, expect, it } from "vitest";
import { isValidPhone, normalizePhone } from "./phone";
import {
  blockedWordSchema,
  firstIssue,
  loginSchema,
  registerSchema,
  sendMessageSchema,
  settingsSchema,
} from "./validation";

describe("phone helpers", () => {
  it("normalizes JIDs and formatted numbers to digits", () => {
    expect(normalizePhone("1234567890@c.us")).toBe("1234567890");
    expect(normalizePhone("1234567890:12@s.whatsapp.net")).toBe("1234567890");
    expect(normalizePhone("+1 (234) 567-890")).toBe("1234567890");
  });

  it("accepts 7 to 15 digits", () => {
    expect(isValidPhone("123456")).toBe(false);
    expect(isValidPhone("1234567")).toBe(true);
    expect(isValidPhone("123456789012345")).toBe(true);
    expect(isValidPhone("1234567890123456")).toBe(false);
  });
});

describe("registerSchema", () => {
  const valid = {
    username: "  Jane_Doe ",
    email: "JANE@Example.com",
    fullName: "Jane Doe",
    password: "supersecret",
    confirmPassword: "supersecret",
  };

  it("normalizes username and email", () => {
    const data = registerSchema.parse(valid);
    expect(data.username).toBe("jane_doe");
    expect(data.email).toBe("jane@example.com");
  });

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: "different" });
    expect(result.success).toBe(false);
  });

  it("rejects usernames with spaces or symbols", () => {
    const result = registerSchema.safeParse({ ...valid, username: "jane doe!" });
    expect(result.success).toBe(false);
    if (!result.success) expect(firstIssue(result.error)).toMatch(/Username/);
  });

  it("rejects short passwords", () => {
    const result = registerSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" });
    expect(result.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("rejects oversized identifiers and passwords", () => {
    expect(loginSchema.safeParse({ identifier: "a".repeat(101), password: "secret123" }).success).toBe(false);
    expect(loginSchema.safeParse({ identifier: "admin", password: "x".repeat(129) }).success).toBe(false);
  });
});

describe("blockedWordSchema", () => {
  it("applies defaults", () => {
    expect(blockedWordSchema.parse({ word: " spam " })).toMatchObject({
      word: "spam",
      exactMatch: false,
      caseSensitive: false,
      action: "block",
      replacementText: null,
    });
  });

  it("keeps replacement text only for replace rules", () => {
    expect(blockedWordSchema.parse({ word: "x", action: "replace", replacementText: "***" }).replacementText).toBe("***");
    expect(blockedWordSchema.parse({ word: "x", action: "warn", replacementText: "***" }).replacementText).toBeNull();
  });

  it("rejects empty words and unknown actions", () => {
    expect(blockedWordSchema.safeParse({ word: "   " }).success).toBe(false);
    expect(blockedWordSchema.safeParse({ word: "x", action: "delete" }).success).toBe(false);
  });
});

describe("sendMessageSchema", () => {
  it("normalizes the recipient", () => {
    expect(sendMessageSchema.parse({ to: "+1 234 567 890", message: "hi" }).to).toBe("1234567890");
  });

  it("rejects invalid numbers and empty messages", () => {
    expect(sendMessageSchema.safeParse({ to: "12", message: "hi" }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ to: "1234567890", message: "   " }).success).toBe(false);
  });
});

describe("settingsSchema", () => {
  it("rejects out-of-range limits", () => {
    const base = {
      maxDevicesPerUser: 3,
      registrationOpen: true,
      messageLogging: true,
      logRetentionDays: 90,
      warnTemplate: "warn",
      blockTemplate: "block",
    };
    expect(settingsSchema.safeParse(base).success).toBe(true);
    expect(settingsSchema.safeParse({ ...base, maxDevicesPerUser: 0 }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...base, logRetentionDays: 5000 }).success).toBe(false);
  });
});
