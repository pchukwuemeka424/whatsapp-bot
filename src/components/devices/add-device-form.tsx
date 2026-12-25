"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, errorMessage } from "@/lib/client/api";

export function AddDeviceForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { device } = await apiFetch<{ device: { id: string } }>("/api/devices", { body: { name } });
      toast.success("Device created. Enter your phone number to connect WhatsApp.");
      router.push(`/devices/${device.id}`);
    } catch (error) {
      toast.error(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Device details</CardTitle>
        <CardDescription>
          Next you will enter your WhatsApp phone number to get a pairing code. On your phone open WhatsApp, go to
          Settings, Linked devices, Link a device, then Link with phone number instead.
        </CardDescription>
      </CardHeader>
      <form onSubmit={submit}>
        <CardContent className="grid gap-2">
          <Label htmlFor="name">Device name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Support line"
            maxLength={60}
            required
            autoFocus
          />
        </CardContent>
        <CardFooter className="mt-4">
          <Button type="submit" disabled={busy || !name.trim()}>
            {busy ? "Creating..." : "Create and connect"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
