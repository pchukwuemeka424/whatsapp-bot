import fs from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { Client, LocalAuth, WAState, type Message } from "whatsapp-web.js";
import { db, unwrap, uuidInList } from "@/lib/db";
import { env } from "@/lib/env";
import { logger as rootLogger } from "@/lib/logger";
import { normalizePhone } from "@/lib/phone";
import { loadRules } from "@/lib/services/filter-rules";
import { notifyDeviceStatus, notifyFilterDigest } from "@/lib/services/notifications";
import { getSettings } from "@/lib/settings";
import {
  getDeviceById,
  getDeviceBySessionId,
  TABLES,
  type DeviceStatus,
  type MessageFlag,
  type MessageType,
} from "@/models";
import { applyFilter, renderTemplate } from "./filter";

const logger = rootLogger.child({ module: "whatsapp" });

const MAX_RECONNECT_ATTEMPTS = 5;
const RECONNECT_BASE_DELAY_MS = 5_000;
const RECONCILE_INTERVAL_MS = 60_000;
const STARTUP_STAGGER_MS = 2_000;
const CONTACT_LOOKUP_TIMEOUT_MS = 3_000;
const CATCH_UP_LOOKBACK_MS = 30_000;
const CATCH_UP_INTERVAL_MS = process.platform === "android" ? 12_000 : 20_000;
const MAX_PROCESSED_IDS = 2_000;

const CHROMIUM_LOCK_FILES = ["SingletonLock", "SingletonCookie", "SingletonSocket"] as const;

function puppeteerArgs(): string[] {
  const args = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--no-first-run", "--disable-gpu"];
  // Termux Chromium crashes in the default multi-process/zygote model.
  if (process.platform === "android") {
    args.push(
      "--single-process",
      "--no-zygote",
      "--enable-features=NetworkServiceInProcess",
      // Phone-number pairing crashes Termux Chromium unless WebGL is off.
      "--disable-webgl",
      "--disable-3d-apis",
    );
  }
  return args;
}

const IGNORED_TYPES = new Set([
  "e2e_notification",
  "notification",
  "notification_template",
  "gp2",
  "group_notification",
  "protocol",
  "revoked",
  "reaction",
  "ciphertext",
  "call_log",
  "debug",
  "broadcast_notification",
]);

export interface DeviceSnapshot {
  sessionId: string;
  deviceId: string;
  status: DeviceStatus;
  qr: string | null;
  pairingCode: string | null;
  phoneNumber: string | null;
  pushName: string | null;
}

export interface ActiveClientInfo extends DeviceSnapshot {
  userId: string;
  name: string;
  startedAt: string;
  reconnectAttempts: number;
}

interface ClientEntry {
  client: Client;
  deviceId: string;
  userId: string;
  name: string;
  status: DeviceStatus;
  qr: string | null;
  pairingCode: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  startedAt: Date;
  stopping: boolean;
  processedIds: Set<string>;
  inflightIds: Set<string>;
  catchUpTimer: NodeJS.Timeout | null;
  catchUpRunning: boolean;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), ms);
    }),
  ]);
}

export function mapMessageType(type: string): MessageType {
  switch (type) {
    case "chat":
      return "text";
    case "image":
    case "album":
      return "image";
    case "video":
      return "video";
    case "audio":
    case "ptt":
      return "audio";
    case "document":
      return "document";
    case "sticker":
      return "sticker";
    case "location":
      return "location";
    default:
      return "other";
  }
}

export class WhatsAppEngine {
  private clients = new Map<string, ClientEntry>();
  private reconnectAttempts = new Map<string, number>();
  private reconnectTimers = new Map<string, NodeJS.Timeout>();
  private reconcileTimer: NodeJS.Timeout | null = null;
  readonly sessionsPath = env.WHATSAPP_SESSION_PATH;

  /** Restores devices that were connected before the last shutdown and starts the health check loop. */
  async bootstrap() {
    await fs.mkdir(this.sessionsPath, { recursive: true });
    await this.clearAllStaleChromiumLocks();

    // No clients exist yet, so any "live" status or QR code in the DB is stale.
    unwrap(
      await db()
        .from(TABLES.devices)
        .update({ status: "disconnected", qr: null, pairing_code: null })
        .in("status", ["initializing", "pending"]),
    );

    const devices = (
      unwrap(await db().from(TABLES.devices).select("session_id").eq("status", "connected")) as { session_id: string }[]
    ).map((row) => ({ sessionId: row.session_id }));
    logger.info({ count: devices.length }, "Restoring previously connected devices");
    devices.forEach((device, index) => {
      setTimeout(() => {
        this.start(device.sessionId).catch((error) =>
          logger.error({ err: error, sessionId: device.sessionId }, "Failed to restore device"),
        );
      }, index * STARTUP_STAGGER_MS);
    });

    this.reconcileTimer = setInterval(() => {
      this.reconcile().catch((error) => logger.error({ err: error }, "Reconcile failed"));
    }, RECONCILE_INTERVAL_MS);
    this.reconcileTimer.unref();
  }

  async start(sessionId: string, options?: { phoneNumber?: string }): Promise<DeviceSnapshot> {
    const existing = this.clients.get(sessionId);
    if (existing) return this.toSnapshot(sessionId, existing);

    const device = await getDeviceBySessionId(sessionId);
    if (!device) throw new Error("Device not found");

    this.clearReconnectTimer(sessionId);
    await this.clearStaleChromiumLocks(sessionId);

    const client = new Client({
      authStrategy: new LocalAuth({ clientId: sessionId, dataPath: this.sessionsPath }),
      webVersionCache: { type: "local", path: path.join(this.sessionsPath, ".wwebjs_cache") },
      qrMaxRetries: 6,
      ...(options?.phoneNumber
        ? { pairWithPhoneNumber: { phoneNumber: normalizePhone(options.phoneNumber), showNotification: true } }
        : {}),
      // Termux Chromium is slower to reach WhatsApp Web's unpaired state.
      authTimeoutMs: process.platform === "android" ? 120_000 : 30_000,
      puppeteer: {
        headless: true,
        dumpio: false,
        executablePath: env.PUPPETEER_EXECUTABLE_PATH,
        args: puppeteerArgs(),
      },
    });

    const entry: ClientEntry = {
      client,
      deviceId: device.id,
      userId: device.userId,
      name: device.name,
      status: "initializing",
      qr: null,
      pairingCode: null,
      phoneNumber: device.phoneNumber ?? null,
      pushName: device.pushName ?? null,
      startedAt: new Date(),
      stopping: false,
      processedIds: new Set(),
      inflightIds: new Set(),
      catchUpTimer: null,
      catchUpRunning: false,
    };
    this.clients.set(sessionId, entry);
    this.registerListeners(sessionId, entry);
    await this.setStatus(sessionId, "initializing");

    client.initialize().catch(async (error: unknown) => {
      if (entry.pairingCode || entry.status === "pending" || entry.status === "connected") {
        logger.warn({ err: error, sessionId }, "Initialize settled after pairing started");
        return;
      }
      logger.error({ err: error, sessionId }, "Client failed to initialize");
      await this.teardown(sessionId);
      // A never-linked profile holds no auth worth keeping and may be corrupt, which would
      // make every retry hang; start the next attempt from a clean profile.
      // Android cannot reuse a copied desktop Chromium profile, and a failed launch leaves
      // a half-written profile that keeps timing out.
      if (!entry.phoneNumber || process.platform === "android") await this.removeSessionData(sessionId);
      await this.persistStatus(entry.deviceId, "error");
    });

    logger.info({ sessionId, device: device.name }, "WhatsApp client starting");
    return this.toSnapshot(sessionId, entry);
  }

  /** Stops the browser session. With `logout`, also unlinks the device from the phone and wipes local auth. */
  async stop(sessionId: string, { logout = false } = {}): Promise<void> {
    this.clearReconnectTimer(sessionId);
    this.reconnectAttempts.delete(sessionId);
    const entry = this.clients.get(sessionId);
    if (entry) {
      entry.stopping = true;
      if (logout && entry.status === "connected") {
        await entry.client.logout().catch((error) => logger.warn({ err: error, sessionId }, "Logout failed"));
      }
      await this.teardown(sessionId);
    }
    if (logout) await this.removeSessionData(sessionId);

    const { error } = await db()
      .from(TABLES.devices)
      .update({
        status: "disconnected",
        qr: null,
        pairing_code: null,
        last_seen: new Date().toISOString(),
        ...(logout ? { phone_number: null, push_name: null } : {}),
      })
      .eq("session_id", sessionId);
    if (error) logger.error({ err: error, sessionId }, "Failed to persist device stop");
  }

  async restart(sessionId: string): Promise<DeviceSnapshot> {
    await this.stop(sessionId);
    return this.start(sessionId);
  }

  /** Links the device using a WhatsApp phone-number pairing code instead of a QR scan. */
  async pairWithPhone(sessionId: string, phoneNumber: string): Promise<DeviceSnapshot> {
    const normalized = normalizePhone(phoneNumber);
    const existing = this.clients.get(sessionId);
    if (existing && existing.status === "pending") {
      const code = await existing.client.requestPairingCode(normalized, true);
      existing.pairingCode = code;
      existing.qr = null;
      await this.setStatus(sessionId, "pending");
      return this.toSnapshot(sessionId, existing);
    }
    if (existing) await this.stop(sessionId);
    return this.start(sessionId, { phoneNumber: normalized });
  }

  async sendMessage(sessionId: string, to: string, text: string): Promise<void> {
    const entry = this.clients.get(sessionId);
    if (!entry || entry.status !== "connected") throw new Error("Device is not connected");

    const numberId = await entry.client.getNumberId(normalizePhone(to));
    if (!numberId) throw new Error("This number is not registered on WhatsApp");
    await entry.client.sendMessage(numberId._serialized, text);
  }

  getSnapshot(sessionId: string): DeviceSnapshot | null {
    const entry = this.clients.get(sessionId);
    return entry ? this.toSnapshot(sessionId, entry) : null;
  }

  listActive(): ActiveClientInfo[] {
    return [...this.clients.entries()].map(([sessionId, entry]) => ({
      ...this.toSnapshot(sessionId, entry),
      userId: entry.userId,
      name: entry.name,
      startedAt: entry.startedAt.toISOString(),
      reconnectAttempts: this.reconnectAttempts.get(sessionId) ?? 0,
    }));
  }

  async removeSessionData(sessionId: string) {
    await fs.rm(path.join(this.sessionsPath, `session-${sessionId}`), { recursive: true, force: true });
  }

  /**
   * Chromium refuses to open a profile whose SingletonLock came from another host.
   * Copied session folders keep those locks, so drop them before launch.
   */
  private async clearStaleChromiumLocks(sessionId: string) {
    const profileDir = path.join(this.sessionsPath, `session-${sessionId}`);
    await Promise.all(
      CHROMIUM_LOCK_FILES.map((name) => fs.rm(path.join(profileDir, name), { force: true, recursive: true })),
    );
  }

  private async clearAllStaleChromiumLocks() {
    const entries = await fs.readdir(this.sessionsPath, { withFileTypes: true }).catch(() => []);
    await Promise.all(
      entries
        .filter((entry) => entry.isDirectory() && entry.name.startsWith("session-"))
        .map((entry) => this.clearStaleChromiumLocks(entry.name.slice("session-".length))),
    );
  }

  /** Deletes auth folders that no longer belong to any device. */
  async cleanupOrphanedSessions(): Promise<string[]> {
    const rows = unwrap(await db().from(TABLES.devices).select("session_id")) as { session_id: string }[];
    const known = new Set(rows.map((row) => row.session_id));
    const entries = await fs.readdir(this.sessionsPath, { withFileTypes: true }).catch(() => []);
    const removed: string[] = [];
    for (const dirent of entries) {
      if (!dirent.isDirectory() || !dirent.name.startsWith("session-")) continue;
      const sessionId = dirent.name.slice("session-".length);
      if (!known.has(sessionId) && !this.clients.has(sessionId)) {
        await fs.rm(path.join(this.sessionsPath, dirent.name), { recursive: true, force: true });
        removed.push(sessionId);
      }
    }
    logger.info({ removed: removed.length }, "Orphaned session cleanup finished");
    return removed;
  }

  /** Destroys all browsers but keeps DB status so connected devices are restored on next boot. */
  async shutdown() {
    if (this.reconcileTimer) clearInterval(this.reconcileTimer);
    for (const timer of this.reconnectTimers.values()) clearTimeout(timer);
    this.reconnectTimers.clear();
    await Promise.allSettled(
      [...this.clients.values()].map((entry) => {
        entry.stopping = true;
        this.stopCatchUp(entry);
        return entry.client.destroy();
      }),
    );
    this.clients.clear();
  }

  private registerListeners(sessionId: string, entry: ClientEntry) {
    const { client } = entry;

    client.on("qr", async (qr: string) => {
      try {
        entry.qr = await QRCode.toDataURL(qr, { margin: 1, width: 320 });
        entry.pairingCode = null;
        await this.setStatus(sessionId, "pending");
      } catch (error) {
        logger.error({ err: error, sessionId }, "Failed to render QR code");
      }
    });

    client.on("code", async (code: string) => {
      entry.pairingCode = code;
      entry.qr = null;
      await this.setStatus(sessionId, "pending");
    });

    client.on("ready", async () => {
      entry.qr = null;
      entry.pairingCode = null;
      entry.phoneNumber = client.info?.wid?.user ?? null;
      entry.pushName = client.info?.pushname ?? null;
      this.reconnectAttempts.delete(sessionId);
      await this.setStatus(sessionId, "connected", {
        phone_number: entry.phoneNumber,
        push_name: entry.pushName,
        last_seen: new Date().toISOString(),
      });
      logger.info({ sessionId, pushName: entry.pushName }, "WhatsApp client ready");
      this.startCatchUp(sessionId, entry);
      void this.catchUpRecent(sessionId, entry);
    });

    client.on("auth_failure", async (message: string) => {
      logger.warn({ sessionId, message }, "Authentication failure");
      await this.setStatus(sessionId, "error");
    });

    client.on("disconnected", async (reason: string) => {
      logger.warn({ sessionId, reason }, "WhatsApp client disconnected");
      const wasConnected = entry.status === "connected";
      await this.teardown(sessionId);
      if (entry.stopping) return;

      const loggedOut = String(reason).toUpperCase() === WAState.UNPAIRED || String(reason).toUpperCase() === "LOGOUT";
      if (loggedOut) {
        await this.removeSessionData(sessionId);
        await this.persistStatus(entry.deviceId, "disconnected", { phone_number: null, push_name: null });
      } else {
        await this.persistStatus(entry.deviceId, "disconnected");
      }
      if (wasConnected && !loggedOut) this.scheduleReconnect(sessionId);
    });

    const onIncoming = (message: Message) => {
      this.handleIncoming(sessionId, entry, message).catch((error) =>
        logger.error({ err: error, sessionId }, "Failed to process incoming message"),
      );
    };

    client.on("message", onIncoming);

    client.on("message_create", (message: Message) => {
      if (message.fromMe) {
        this.logOutgoing(entry, message).catch((error) =>
          logger.error({ err: error, sessionId }, "Failed to log outgoing message"),
        );
        return;
      }
      // Some WhatsApp Web builds emit message_create without a matching message event.
      onIncoming(message);
    });
  }

  private messageKey(message: Message): string | null {
    return message.id?._serialized || null;
  }

  private rememberProcessed(entry: ClientEntry, key: string) {
    entry.processedIds.add(key);
    if (entry.processedIds.size <= MAX_PROCESSED_IDS) return;
    const oldest = entry.processedIds.values().next().value;
    if (oldest) entry.processedIds.delete(oldest);
  }

  private async resolveSender(message: Message): Promise<string> {
    const fallback = normalizePhone(message.author || message.from);
    const contact = await withTimeout(
      message.getContact().catch(() => null),
      CONTACT_LOOKUP_TIMEOUT_MS,
    );
    const fromContact = contact?.number ? normalizePhone(contact.number) : "";
    return fromContact || fallback;
  }

  private startCatchUp(sessionId: string, entry: ClientEntry) {
    this.stopCatchUp(entry);
    entry.catchUpTimer = setInterval(() => {
      void this.catchUpRecent(sessionId, entry);
    }, CATCH_UP_INTERVAL_MS);
    entry.catchUpTimer.unref();
  }

  private stopCatchUp(entry: ClientEntry) {
    if (!entry.catchUpTimer) return;
    clearInterval(entry.catchUpTimer);
    entry.catchUpTimer = null;
  }

  /** Picks up inbound messages that arrived before ready or whose live events never fired. */
  private async catchUpRecent(sessionId: string, entry: ClientEntry) {
    if (entry.status !== "connected" || entry.stopping || entry.catchUpRunning) return;
    entry.catchUpRunning = true;
    try {
      const page = entry.client.pupPage;
      if (!page) return;
      const cutoff = Math.floor((entry.startedAt.getTime() - CATCH_UP_LOOKBACK_MS) / 1000);
      const ids = await withTimeout(
        page.evaluate((cutoffTs: number) => {
          const runtime = window as unknown as {
            require: (name: string) => { Msg: { getModelsArray: () => Array<{ id?: { fromMe?: boolean; _serialized?: string; $1?: string }; t?: number; type?: string }> } };
          };
          const msgs = runtime.require("WAWebCollections").Msg.getModelsArray() || [];
          return msgs
            .filter((msg) => !msg.id?.fromMe && (msg.t ?? 0) >= cutoffTs && msg.type !== "ciphertext")
            .sort((a, b) => (a.t ?? 0) - (b.t ?? 0))
            .slice(-40)
            .map((msg) => msg.id?._serialized || msg.id?.$1 || "")
            .filter(Boolean);
        }, cutoff),
        8_000,
      );
      if (!ids) {
        logger.warn({ sessionId }, "Recent message catch-up timed out reading messages");
        return;
      }
      for (const id of ids) {
        if (entry.processedIds.has(id) || entry.inflightIds.has(id)) continue;
        const message = await withTimeout(entry.client.getMessageById(id), 5_000);
        if (!message || message.fromMe) continue;
        await this.handleIncoming(sessionId, entry, message);
      }
    } catch (error) {
      logger.warn({ err: error, sessionId }, "Recent message catch-up failed");
    } finally {
      entry.catchUpRunning = false;
    }
  }

  private async handleIncoming(sessionId: string, entry: ClientEntry, message: Message) {
    const key = this.messageKey(message);
    if (key) {
      if (entry.processedIds.has(key) || entry.inflightIds.has(key)) return;
      entry.inflightIds.add(key);
    }

    try {
      if (message.from === "status@broadcast" || message.isStatus || IGNORED_TYPES.has(message.type)) {
        if (key) this.rememberProcessed(entry, key);
        return;
      }

      const sender = await this.resolveSender(message);
      const receiver = normalizePhone(message.to);
      const type = mapMessageType(message.type);
      const body = message.body ?? "";

      const blocked = unwrap(
        await db()
          .from(TABLES.blocklist)
          .select("id")
          .eq("device_id", entry.deviceId)
          .eq("phone_number", sender)
          .eq("is_excluded", false)
          .maybeSingle(),
      );
      if (blocked) {
        logger.debug({ sessionId, sender }, "Ignored message from blocked contact");
        if (key) this.rememberProcessed(entry, key);
        return;
      }

      const [settings, device, rules] = await Promise.all([
        getSettings(),
        getDeviceById(entry.deviceId),
        loadRules(entry.deviceId),
      ]);
      if (!device) return;

      const result = applyFilter(rules, body);
      const vars = (word: string) => ({ word, time: new Date().toLocaleString() });
      const logContent = body || `[${type}]`;
      let flag: MessageFlag | null = null;

      if (result.blockedBy) {
        flag = "blocked";
        const notified = await this.notify(
          entry,
          message.from,
          renderTemplate(device.blockTemplate || settings.blockTemplate, vars(result.blockedBy.word)),
        );
        await this.insert(TABLES.warnings, {
          device_id: entry.deviceId,
          phone_number: sender,
          blocked_word_id: result.blockedBy.id,
          word: result.blockedBy.word,
          action: "block",
          original_message: body,
          processed_message: null,
          notified,
        });
        void notifyFilterDigest(entry.deviceId, result.blockedBy.word);
      } else {
        if (result.warnings.length > 0) {
          flag = "warned";
          const words = result.warnings.map((rule) => rule.word).join('", "');
          const notified = await this.notify(
            entry,
            message.from,
            renderTemplate(device.warnTemplate || settings.warnTemplate, vars(words)),
          );
          await this.insert(
            TABLES.warnings,
            result.warnings.map((rule) => ({
              device_id: entry.deviceId,
              phone_number: sender,
              blocked_word_id: rule.id,
              word: rule.word,
              action: "warn",
              original_message: body,
              processed_message: body,
              notified,
            })),
          );
          void notifyFilterDigest(entry.deviceId, result.warnings[0]?.word ?? "filtered");
        }
        if (result.replacements.length > 0) {
          flag ??= "filtered";
          await this.insert(
            TABLES.warnings,
            result.replacements.map((rule) => ({
              device_id: entry.deviceId,
              phone_number: sender,
              blocked_word_id: rule.id,
              word: rule.word,
              action: "replace",
              original_message: body,
              processed_message: result.processedText,
              notified: false,
            })),
          );
        }
      }

      if (settings.messageLogging) {
        await this.insert(TABLES.messageLogs, {
          device_id: entry.deviceId,
          direction: "in",
          from: sender,
          to: receiver,
          type,
          content: result.blockedBy ? logContent : result.processedText || logContent,
          flag,
        });
      }

      if (flag) {
        logger.info({ sessionId, sender, flag, words: result.violations.map((r) => r.word) }, "Message filtered");
      }
      if (key) this.rememberProcessed(entry, key);
    } finally {
      if (key) entry.inflightIds.delete(key);
    }
  }

  private async logOutgoing(entry: ClientEntry, message: Message) {
    const settings = await getSettings();
    if (!settings.messageLogging) return;
    await this.insert(TABLES.messageLogs, {
      device_id: entry.deviceId,
      direction: "out",
      from: normalizePhone(message.from),
      to: normalizePhone(message.to),
      type: mapMessageType(message.type),
      content: message.body || `[${mapMessageType(message.type)}]`,
    });
  }

  private async notify(entry: ClientEntry, chatId: string, text: string): Promise<boolean> {
    if (entry.status !== "connected") return false;
    try {
      await entry.client.sendMessage(chatId, text);
      return true;
    } catch (error) {
      logger.warn({ err: error }, "Failed to send filter notification");
      return false;
    }
  }

  /** Verifies live clients actually respond, and clears DB states that have no backing client. */
  private async reconcile() {
    for (const [sessionId, entry] of this.clients) {
      if (entry.status !== "connected") continue;
      const state = await Promise.race([
        entry.client.getState().catch(() => null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000)),
      ]);
      if (state === WAState.CONNECTED) {
        await db().from(TABLES.devices).update({ last_seen: new Date().toISOString() }).eq("id", entry.deviceId);
      } else {
        logger.warn({ sessionId, state }, "Client unhealthy, restarting");
        await this.teardown(sessionId);
        await this.persistStatus(entry.deviceId, "disconnected");
        this.scheduleReconnect(sessionId);
      }
    }

    const keep = [...this.clients.keys(), ...this.reconnectTimers.keys()];
    let stale = db()
      .from(TABLES.devices)
      .update({ status: "disconnected", qr: null, pairing_code: null })
      .in("status", ["initializing", "pending", "connected"]);
    if (keep.length > 0) stale = stale.not("session_id", "in", uuidInList(keep));
    unwrap(await stale);
  }

  private scheduleReconnect(sessionId: string) {
    const attempt = (this.reconnectAttempts.get(sessionId) ?? 0) + 1;
    if (attempt > MAX_RECONNECT_ATTEMPTS) {
      logger.warn({ sessionId }, "Giving up reconnecting after max attempts");
      this.reconnectAttempts.delete(sessionId);
      return;
    }
    this.reconnectAttempts.set(sessionId, attempt);
    const delay = RECONNECT_BASE_DELAY_MS * 2 ** (attempt - 1);
    logger.info({ sessionId, attempt, delay }, "Scheduling reconnect");
    this.clearReconnectTimer(sessionId);
    const timer = setTimeout(() => {
      this.reconnectTimers.delete(sessionId);
      this.start(sessionId).catch((error) => {
        logger.error({ err: error, sessionId }, "Reconnect failed");
        this.scheduleReconnect(sessionId);
      });
    }, delay);
    timer.unref();
    this.reconnectTimers.set(sessionId, timer);
  }

  private clearReconnectTimer(sessionId: string) {
    const timer = this.reconnectTimers.get(sessionId);
    if (timer) clearTimeout(timer);
    this.reconnectTimers.delete(sessionId);
  }

  private async teardown(sessionId: string) {
    const entry = this.clients.get(sessionId);
    if (!entry) return;
    this.clients.delete(sessionId);
    this.stopCatchUp(entry);
    entry.client.removeAllListeners();
    await entry.client.destroy().catch(() => undefined);
  }

  /** Persists the entry's status and QR; Supabase Realtime pushes the row change to subscribers. */
  private async setStatus(sessionId: string, status: DeviceStatus, extra: Record<string, unknown> = {}) {
    const entry = this.clients.get(sessionId);
    if (!entry) return;
    entry.status = status;
    await this.persistStatus(entry.deviceId, status, { qr: entry.qr, pairing_code: entry.pairingCode, ...extra });
  }

  private async persistStatus(deviceId: string, status: DeviceStatus, extra: Record<string, unknown> = {}) {
    const previous = unwrap(
      await db().from(TABLES.devices).select("status").eq("id", deviceId).maybeSingle(),
    ) as { status: string } | null;
    const { error } = await db()
      .from(TABLES.devices)
      .update({ status, qr: null, pairing_code: null, ...extra })
      .eq("id", deviceId);
    if (error) logger.error({ err: error, deviceId }, "Failed to persist device status");
    if (status === "disconnected" || status === "error") {
      void notifyDeviceStatus(deviceId, status, previous?.status ?? null);
    }
  }

  private async insert(table: string, rows: Record<string, unknown> | Record<string, unknown>[]) {
    unwrap(await db().from(table).insert(rows));
  }

  private toSnapshot(sessionId: string, entry: ClientEntry): DeviceSnapshot {
    return {
      sessionId,
      deviceId: entry.deviceId,
      status: entry.status,
      qr: entry.qr,
      pairingCode: entry.pairingCode,
      phoneNumber: entry.phoneNumber,
      pushName: entry.pushName,
    };
  }
}
