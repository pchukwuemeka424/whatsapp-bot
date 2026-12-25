// Shapes shared between server pages and client components. Rows come from Supabase
// with snake_case columns and are converted with `camelize` (see lib/case.ts).

export type DeviceStatus = "initializing" | "pending" | "connected" | "disconnected" | "error";
export type FilterAction = "block" | "warn" | "replace";
export type Role = "user" | "admin" | "super_admin";
export type MessageFlag = "blocked" | "warned" | "filtered";
export type MessageType = "text" | "image" | "video" | "audio" | "document" | "sticker" | "location" | "other";

export interface UserDTO {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  lastLogin: string | null;
  onboardingDismissed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceDTO {
  id: string;
  userId: string;
  name: string;
  sessionId: string;
  phoneNumber: string | null;
  pushName: string | null;
  status: DeviceStatus;
  qr: string | null;
  pairingCode: string | null;
  lastSeen: string | null;
  warnTemplate: string | null;
  blockTemplate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceLiveState {
  sessionId: string;
  deviceId: string;
  status: DeviceStatus;
  qr: string | null;
  pairingCode: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  lastSeen?: string | null;
}

export interface BlocklistEntryDTO {
  id: string;
  deviceId: string;
  phoneNumber: string;
  contactName: string | null;
  reason: string | null;
  isExcluded: boolean;
  createdAt: string;
}

export interface BlockedWordDTO {
  id: string;
  deviceId: string | null;
  word: string;
  exactMatch: boolean;
  caseSensitive: boolean;
  action: FilterAction;
  replacementText: string | null;
  createdBy: string | null;
  createdAt: string;
  deviceName?: string | null;
  ownerUsername?: string | null;
}

export interface MessageLogDTO {
  id: string;
  deviceId: string;
  direction: "in" | "out";
  from: string;
  to: string;
  type: MessageType;
  content: string;
  flag: MessageFlag | null;
  createdAt: string;
  deviceName?: string | null;
}

export interface WarningDTO {
  id: string;
  deviceId: string;
  phoneNumber: string;
  blockedWordId: string | null;
  word: string;
  action: FilterAction;
  originalMessage: string;
  processedMessage: string | null;
  notified: boolean;
  createdAt: string;
  deviceName?: string | null;
}

export type ScheduleStatus = "pending" | "sending" | "sent" | "failed" | "cancelled";

export interface MessageTemplateDTO {
  id: string;
  userId: string;
  name: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduledMessageDTO {
  id: string;
  userId: string;
  deviceId: string;
  templateId: string | null;
  phoneNumber: string;
  body: string;
  scheduledAt: string;
  status: ScheduleStatus;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
  deviceName?: string | null;
}

export interface NotificationDTO {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  deviceId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface ActivityItemDTO {
  id: string;
  kind: "message" | "warning" | "device";
  title: string;
  detail: string;
  href: string;
  createdAt: string;
  userId: string | null;
  userName: string | null;
  deviceId: string | null;
  deviceName: string | null;
}

export interface ActivityPageDTO {
  items: ActivityItemDTO[];
  hasMore: boolean;
  nextOffset: number;
}

export interface DailyCount {
  date: string;
  count: number;
}

export interface AuditLogDTO {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

export interface FilterResultDTO {
  blocked: boolean;
  blockedBy: { word: string } | null;
  warnings: { word: string }[];
  replacements: { word: string }[];
  violations: { id: string; word: string; action: FilterAction }[];
  processedText: string;
}
