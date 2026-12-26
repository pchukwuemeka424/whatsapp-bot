import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { db, isUniqueViolation, isUuid } from "./db";
import { logger } from "./logger";
import { checkRateLimit } from "./rate-limit";
import { getCurrentUser, type CurrentUser } from "./session";
import { EngineUnavailableError } from "@/lib/whatsapp/runtime";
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

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MAX_BODY_BYTES = 512_000;

function requestHost(request: NextRequest): string {
  return request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host") || request.nextUrl.host;
}

/** Rejects browser cross-origin mutations. SameSite cookies already block most CSRF; this is defense in depth. */
export function assertSameOrigin(request: NextRequest) {
  if (!MUTATING_METHODS.has(request.method)) return;
  const origin = request.headers.get("origin");
  if (!origin) {
    if (request.headers.get("sec-fetch-site") === "cross-site") {
      throw new HttpError(403, "Cross-origin request blocked");
    }
    return;
  }
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, "Invalid request origin");
  }
  if (originHost !== requestHost(request)) throw new HttpError(403, "Cross-origin request blocked");
}

/** Wraps a route handler with uniform JSON error responses. */
export function route<C>(handler: Handler<C>): Handler<C> {
  return async (request, context) => {
    try {
      assertSameOrigin(request);
      const response = await handler(request, context);
      if (!response.headers.has("Cache-Control")) response.headers.set("Cache-Control", "no-store");
      return response;
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
      }
      if (error instanceof EngineUnavailableError) {
        return NextResponse.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "no-store" } });
      }
      if (error instanceof ZodError) {
        return NextResponse.json(
          { error: error.issues[0]?.message ?? "Invalid input", issues: error.issues },
          { status: 400, headers: { "Cache-Control": "no-store" } },
        );
      }
      if (isUniqueViolation(error)) {
        return NextResponse.json(
          { error: "This entry already exists" },
          { status: 409, headers: { "Cache-Control": "no-store" } },
        );
      }
      logger.error({ err: error, path: request.nextUrl.pathname }, "Unhandled API error");
      return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  };
}

export async function parseBody<T>(request: NextRequest, schema: ZodType<T>): Promise<T> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    throw new HttpError(413, "Request body is too large");
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) throw new HttpError(413, "Request body is too large");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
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
