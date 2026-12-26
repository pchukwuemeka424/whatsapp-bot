import { db, unwrap } from "./db";
import { env } from "./env";
import { DEFAULT_LOG_RETENTION_DAYS, TABLES } from "@/models";

export const DEFAULT_WARN_TEMPLATE =
  'Message received\n\nThis conversation does not allow the term "{word}". Please avoid using it in future messages.\n\nTime: {time}';
export const DEFAULT_BLOCK_TEMPLATE =
  'Warning\n\nPlease be advised that messages containing "{word}" are not permitted in this conversation.\n\nTime: {time}\n\nKindly refrain from using this language in future messages.';

export interface AppSettings {
  maxDevicesPerUser: number;
  registrationOpen: boolean;
  messageLogging: boolean;
  logRetentionDays: number;
  warnTemplate: string;
  blockTemplate: string;
}

export function defaultSettings(): AppSettings {
  return {
    maxDevicesPerUser: env.MAX_DEVICES_PER_USER,
    registrationOpen: true,
    messageLogging: true,
    logRetentionDays: DEFAULT_LOG_RETENTION_DAYS,
    warnTemplate: DEFAULT_WARN_TEMPLATE,
    blockTemplate: DEFAULT_BLOCK_TEMPLATE,
  };
}

export async function getSettings(): Promise<AppSettings> {
  const rows = unwrap(await db().from(TABLES.settings).select("key, value"));
  const settings = defaultSettings() as unknown as Record<string, unknown>;
  for (const row of rows as { key: string; value: unknown }[]) {
    if (row.key in settings && row.value !== undefined && row.value !== null) {
      settings[row.key] = row.value;
    }
  }
  return settings as unknown as AppSettings;
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const rows = Object.entries(patch)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ({ key, value }));
  if (rows.length > 0) unwrap(await db().from(TABLES.settings).upsert(rows, { onConflict: "key" }));
  const settings = await getSettings();
  if (patch.logRetentionDays) await purgeExpiredMessageLogs(settings.logRetentionDays);
  return settings;
}

/** Deletes message logs older than the retention window. Returns the number of rows removed. */
export async function purgeExpiredMessageLogs(days?: number): Promise<number> {
  const retention = days ?? (await getSettings()).logRetentionDays;
  return unwrap(await db().rpc("wa_purge_message_logs", { p_days: retention })) as number;
}
