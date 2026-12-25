"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, KeyRound, Loader2, QrCode, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { formatDate } from "@/lib/format";
import type { DeviceDTO, DeviceLiveState } from "@/lib/types";

function formatPairingCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

function ConnectionCard({
  deviceId,
  live,
  onConnect,
  busy,
}: {
  deviceId: string;
  live: DeviceLiveState;
  onConnect: () => void;
  busy: boolean;
}) {
  const [mode, setMode] = useState<"qr" | "phone">("phone");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [pairing, setPairing] = useState(false);

  if (live.status === "connected") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="size-4" />
            Linked
          </CardTitle>
          <CardDescription>This device is online and processing messages.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-1 text-sm">
          <span>Phone: {live.phoneNumber ? `+${live.phoneNumber}` : "Unknown"}</span>
          <span>Name: {live.pushName ?? "Unknown"}</span>
        </CardContent>
      </Card>
    );
  }

  async function requestCode(event: React.FormEvent) {
    event.preventDefault();
    setPairing(true);
    try {
      await apiFetch(`/api/devices/${deviceId}/control`, { body: { action: "pair", phoneNumber } });
      toast.success("Requesting pairing code...");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPairing(false);
    }
  }

  async function copyCode(code: string) {
    await navigator.clipboard.writeText(code).catch(() => undefined);
    toast.success("Pairing code copied");
  }

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            {mode === "qr" ? <QrCode className="size-4" /> : <KeyRound className="size-4" />}
            {mode === "qr" ? "Link with QR code" : "Link with phone number"}
          </CardTitle>
          <div className="flex gap-1 rounded-lg bg-muted p-1">
            <Button
              type="button"
              size="xs"
              variant={mode === "phone" ? "secondary" : "ghost"}
              onClick={() => setMode("phone")}
            >
              Phone number
            </Button>
            <Button
              type="button"
              size="xs"
              variant={mode === "qr" ? "secondary" : "ghost"}
              onClick={() => setMode("qr")}
            >
              QR code
            </Button>
          </div>
        </div>
        <CardDescription>
          {mode === "qr"
            ? "Open WhatsApp on your phone, go to Settings, Linked devices, Link a device, and scan the code."
            : "Enter your WhatsApp phone number to get an 8-character code. On your phone, go to Settings, Linked devices, Link a device, and tap Link with phone number instead."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4">
        {mode === "qr" ? (
          <>
            {live.qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URL from the server, not an optimizable asset
              <img src={live.qr} alt="WhatsApp QR code" className="size-64 rounded-lg border bg-white p-2" />
            ) : live.status === "initializing" || live.status === "pending" ? (
              <div className="flex size-64 flex-col items-center justify-center gap-2 rounded-lg border text-sm text-muted-foreground">
                <Loader2 className="size-6 animate-spin" />
                {live.status === "pending" ? "Authenticating..." : "Starting WhatsApp, this can take a moment..."}
              </div>
            ) : (
              <div className="flex size-64 flex-col items-center justify-center gap-3 rounded-lg border text-center text-sm text-muted-foreground">
                <span>{live.status === "error" ? "The last connection attempt failed." : "The device is offline."}</span>
                <Button onClick={onConnect} disabled={busy}>
                  Generate QR code
                </Button>
              </div>
            )}
            <p className="text-xs text-muted-foreground">The code refreshes automatically. Keep this page open while scanning.</p>
          </>
        ) : (
          <div className="grid w-full max-w-sm gap-4">
            <form onSubmit={requestCode} className="grid gap-3">
              <div className="grid gap-2">
                <Label htmlFor="pair-phone">Phone number</Label>
                <Input
                  id="pair-phone"
                  placeholder="e.g. 15551234567"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">Include the country code, without + or spaces.</p>
              </div>
              <Button type="submit" disabled={pairing || busy}>
                {pairing ? "Requesting code..." : "Get pairing code"}
              </Button>
            </form>
            {live.pairingCode ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border bg-muted/40 p-4 text-center">
                <span className="text-xs text-muted-foreground">Enter this code in WhatsApp</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-2xl font-semibold tracking-widest">
                    {formatPairingCode(live.pairingCode)}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => copyCode(live.pairingCode!)}
                    aria-label="Copy pairing code"
                  >
                    <Copy className="size-4" />
                  </Button>
                </div>
              </div>
            ) : live.status === "initializing" ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border p-4 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Starting WhatsApp, this can take a moment...
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SettingsCard({ device }: { device: DeviceDTO }) {
  const router = useRouter();
  const [name, setName] = useState(device.name);
  const [warnTemplate, setWarnTemplate] = useState(device.warnTemplate ?? "");
  const [blockTemplate, setBlockTemplate] = useState(device.blockTemplate ?? "");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiFetch(`/api/devices/${device.id}`, { method: "PATCH", body: { name, warnTemplate, blockTemplate } });
      toast.success("Device settings saved");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] ring-border/80">
      <CardHeader>
        <CardTitle>Device settings</CardTitle>
        <CardDescription>
          Custom notices sent to senders when a filter triggers. Leave empty to use the system default. Use{" "}
          <code>{"{word}"}</code> and <code>{"{time}"}</code> as placeholders.
        </CardDescription>
      </CardHeader>
      <form onSubmit={save}>
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="device-name">Name</Label>
            <Input id="device-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="warn-template">Warning notice</Label>
            <Textarea id="warn-template" value={warnTemplate} onChange={(e) => setWarnTemplate(e.target.value)} rows={3} maxLength={1000} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="block-template">Blocked notice</Label>
            <Textarea id="block-template" value={blockTemplate} onChange={(e) => setBlockTemplate(e.target.value)} rows={3} maxLength={1000} />
          </div>
          <p className="text-xs text-muted-foreground">Created {formatDate(device.createdAt)}</p>
        </CardContent>
        <CardFooter className="mt-4">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving..." : "Save settings"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

export function OverviewTab({
  device,
  live,
  onConnect,
  busy,
}: {
  device: DeviceDTO;
  live: DeviceLiveState;
  onConnect: () => void;
  busy: boolean;
}) {
  return <ConnectionCard deviceId={device.id} live={live} onConnect={onConnect} busy={busy} />;
}
