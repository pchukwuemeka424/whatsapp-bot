import { camelize, camelizeAll } from "@/lib/case";
import { db, unwrap, unwrapCount } from "@/lib/db";
import type {
  AuditLogDTO,
  BlockedWordDTO,
  BlocklistEntryDTO,
  DeviceDTO,
  MessageLogDTO,
  MessageTemplateDTO,
  UserDTO,
  WarningDTO,
} from "@/lib/types";

export type {
  DeviceStatus,
  FilterAction,
  MessageFlag,
  MessageType,
  Role,
} from "@/lib/types";

export const ROLES = ["user", "admin", "super_admin"] as const;
export const DEVICE_STATUSES = ["initializing", "pending", "connected", "disconnected", "error"] as const;
export const FILTER_ACTIONS = ["block", "warn", "replace"] as const;
export const MESSAGE_TYPES = ["text", "image", "video", "audio", "document", "sticker", "location", "other"] as const;
export const MESSAGE_FLAGS = ["blocked", "warned", "filtered"] as const;
export const DEFAULT_LOG_RETENTION_DAYS = 90;

export type User = UserDTO;
export type UserWithPassword = UserDTO & { passwordHash: string };
export type Device = DeviceDTO;
export type BlocklistEntry = BlocklistEntryDTO;
export type BlockedWord = BlockedWordDTO;
export type Warning = WarningDTO;
export type MessageLog = MessageLogDTO;
export type AuditLog = AuditLogDTO;

export const TABLES = {
  users: "wa_users",
  devices: "wa_devices",
  blocklist: "wa_blocklist_entries",
  blockedWords: "wa_blocked_words",
  warnings: "wa_warnings",
  messageLogs: "wa_message_logs",
  settings: "wa_settings",
  auditLogs: "wa_audit_logs",
  templates: "wa_message_templates",
  schedules: "wa_scheduled_messages",
  notifications: "wa_notifications",
} as const;

/** Every user column except the password hash. */
export const USER_COLUMNS =
  "id, username, email, full_name, role, is_active, last_login, onboarding_dismissed, created_at, updated_at";

export function isAdminRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

export async function getUserById(id: string): Promise<User | null> {
  const row = unwrap(await db().from(TABLES.users).select(USER_COLUMNS).eq("id", id).maybeSingle());
  return row ? camelize<User>(row) : null;
}

export async function getDeviceById(id: string): Promise<Device | null> {
  const row = unwrap(await db().from(TABLES.devices).select("*").eq("id", id).maybeSingle());
  return row ? camelize<Device>(row) : null;
}

export async function getDeviceBySessionId(sessionId: string): Promise<Device | null> {
  const row = unwrap(await db().from(TABLES.devices).select("*").eq("session_id", sessionId).maybeSingle());
  return row ? camelize<Device>(row) : null;
}

export async function listUserDevices(userId: string): Promise<Device[]> {
  const rows = unwrap(
    await db().from(TABLES.devices).select("*").eq("user_id", userId).order("created_at", { ascending: false }),
  );
  return camelizeAll<Device>(rows);
}

export async function listUserTemplates(userId: string): Promise<MessageTemplateDTO[]> {
  const rows = unwrap(
    await db().from(TABLES.templates).select("*").eq("user_id", userId).order("created_at", { ascending: false }),
  );
  return camelizeAll<MessageTemplateDTO>(rows);
}

export async function countUserDevices(userId: string): Promise<number> {
  return unwrapCount(
    await db().from(TABLES.devices).select("id", { count: "exact", head: true }).eq("user_id", userId),
  );
}

/** Counts rows in `table` belonging to any of `deviceIds`, optionally within a time window. */
export async function countForDevices(
  table: typeof TABLES.messageLogs | typeof TABLES.warnings,
  deviceIds: string[],
  since?: Date,
  until?: Date,
): Promise<number> {
  if (deviceIds.length === 0) return 0;
  let query = db().from(table).select("id", { count: "exact", head: true }).in("device_id", deviceIds);
  if (since) query = query.gte("created_at", since.toISOString());
  if (until) query = query.lt("created_at", until.toISOString());
  return unwrapCount(await query);
}
