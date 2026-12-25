import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { db, isUniqueViolation, isUuid } from "./db";
import { logger } from "./logger";
import { checkRateLimit } from "./rate-limit";
import { getCurrentUser, type CurrentUser } from "./session";
import { getDeviceById, isAdminRole, TABLES, type Device } from "@/models";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Handler<C> = (request: NextRequest, context: C) => Promise<Response>;

/** Wraps a route handler with uniform JSON error responses. */
export function route<C>(handler: Handler<C>): Handler<C> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      if (error instanceof ZodError) {
        return NextResponse.json(
          { error: error.issues[0]?.message ?? "Invalid input", issues: error.issues },
          { status: 400 },
        );
      }
      if (isUniqueViolation(error)) {
        return NextResponse.json({ error: "This entry already exists" }, { status: 409 });
      }
      logger.error({ err: error, path: request.nextUrl.pathname }, "Unhandled API error");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

export async function parseBody<T>(request: NextRequest, schema: ZodType<T>): Promise<T> {
  const body = await request.json().catch(() => {
    throw new HttpError(400, "Request body must be valid JSON");
  });
  return schema.parse(body);
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Authentication required");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isAdminRole(user.role)) throw new HttpError(403, "Admin access required");
  return user;
}

export function assertUuid(id: string, label = "Resource") {
  if (!isUuid(id)) throw new HttpError(404, `${label} not found`);
}

/** Loads a device the user owns; admins may access any device. */
export async function getAccessibleDevice(user: CurrentUser, deviceId: string): Promise<Device> {
  assertUuid(deviceId, "Device");
  const device = await getDeviceById(deviceId);
  if (!device || (device.userId !== user.id && !isAdminRole(user.role))) {
    throw new HttpError(404, "Device not found");
  }
  return device;
}

export function enforceRateLimit(key: string, limit: number, windowMs: number) {
  const result = checkRateLimit(key, limit, windowMs);
  if (!result.ok) throw new HttpError(429, `Too many requests. Try again in ${result.retryAfter}s.`);
}

export function pagination(request: NextRequest, maxLimit = 100) {
  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(params.get("limit") ?? "25", 10) || 25));
  return { page, limit, skip: (page - 1) * limit };
}

/** Records an admin action; only written when an admin acts, including on other users' devices. */
export async function audit(
  actor: CurrentUser,
  action: string,
  target?: { type: string; id: string },
  details?: Record<string, unknown>,
) {
  if (!isAdminRole(actor.role)) return;
  const { error } = await db()
    .from(TABLES.auditLogs)
    .insert({
      actor_id: actor.id,
      actor_name: actor.username,
      action,
      target_type: target?.type ?? null,
      target_id: target?.id ?? null,
      details: details ?? null,
    });
  if (error) logger.error({ err: error }, "Failed to write audit log");
}
