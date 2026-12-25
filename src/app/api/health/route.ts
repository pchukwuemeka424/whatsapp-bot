import { NextResponse } from "next/server";
import { pingDB } from "@/lib/db";
import { tryGetEngine } from "@/lib/whatsapp/runtime";

export async function GET() {
  const engine = tryGetEngine();
  const database = (await pingDB().catch(() => false)) ? "connected" : "disconnected";
  const healthy = database === "connected" && engine !== null;
  return NextResponse.json(
    {
      status: healthy ? "healthy" : "degraded",
      database,
      engine: engine ? "running" : "stopped",
      activeClients: engine?.listActive().length ?? 0,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 },
  );
}
