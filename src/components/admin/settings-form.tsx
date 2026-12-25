"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/client/api";
import type { AppSettings } from "@/lib/settings";

export function SettingsForm({ initial }: { initial: AppSettings }) {
  const [settings, setSettings] = useState(initial);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await apiFetch<{ settings: AppSettings }>("/api/admin/settings", { method: "PATCH", body: settings });
      setSettings(data.settings);
      toast.success("Settings saved");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Accounts and devices</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="s-max">Maximum devices per user</Label>
            <Input
              id="s-max"
              type="number"
              min={1}
              max={50}
              value={settings.maxDevicesPerUser}
              onChange={(e) => set("maxDevicesPerUser", Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">Admins are not limited.</p>
          </div>
          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="grid">
              <span className="font-medium">Open registration</span>
              <span className="text-xs text-muted-foreground">Allow anyone to create an account.</span>
            </span>
            <Switch
              aria-label="Open registration"
              checked={settings.registrationOpen} onCheckedChange={(v) => set("registrationOpen", v)} />
          </label>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Message logging</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="grid">
              <span className="font-medium">Log messages</span>
              <span className="text-xs text-muted-foreground">Filter events are always recorded.</span>
            </span>
            <Switch
              aria-label="Log messages"
              checked={settings.messageLogging} onCheckedChange={(v) => set("messageLogging", v)} />
          </label>
          <div className="grid gap-2">
            <Label htmlFor="s-retention">Keep message logs for (days)</Label>
            <Input
              id="s-retention"
              type="number"
              min={1}
              max={3650}
              value={settings.logRetentionDays}
              onChange={(e) => set("logRetentionDays", Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">Older logs are purged automatically every hour.</p>
          </div>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Default notices</CardTitle>
          <CardDescription>
            Sent to senders when a filter triggers, unless a device overrides them. Placeholders:{" "}
            <code>{"{word}"}</code>, <code>{"{time}"}</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="s-warn">Warning notice</Label>
            <Textarea id="s-warn" rows={5} value={settings.warnTemplate} onChange={(e) => set("warnTemplate", e.target.value)} />
            <p className="rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap text-muted-foreground">
              Preview: {settings.warnTemplate.replaceAll("{word}", "example").replaceAll("{time}", "now")}
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="s-block">Blocked notice</Label>
            <Textarea id="s-block" rows={5} value={settings.blockTemplate} onChange={(e) => set("blockTemplate", e.target.value)} />
            <p className="rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap text-muted-foreground">
              Preview: {settings.blockTemplate.replaceAll("{word}", "example").replaceAll("{time}", "now")}
            </p>
          </div>
        </CardContent>
      </Card>
      <div className="lg:col-span-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving..." : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
