"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { FilterSelect } from "@/components/filter-select";
import { EmptyState } from "@/components/page-parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { formatDate } from "@/lib/format";
import type { DeviceDTO, MessageTemplateDTO, ScheduledMessageDTO } from "@/lib/types";

export function SchedulesManager({ deviceId }: { deviceId?: string }) {
  const [items, setItems] = useState<ScheduledMessageDTO[] | null>(null);
  const [devices, setDevices] = useState<DeviceDTO[]>([]);
  const [templates, setTemplates] = useState<MessageTemplateDTO[]>([]);
  const [form, setForm] = useState({
    deviceId: deviceId ?? "",
    phoneNumber: "",
    body: "",
    scheduledAt: "",
    templateId: "",
  });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    Promise.all([
      apiFetch<{ items: ScheduledMessageDTO[] }>("/api/schedules"),
      apiFetch<{ devices: DeviceDTO[] }>("/api/devices"),
      apiFetch<{ items: MessageTemplateDTO[] }>("/api/templates"),
    ])
      .then(([schedules, deviceData, templateData]) => {
        setItems(deviceId ? schedules.items.filter((item) => item.deviceId === deviceId) : schedules.items);
        setDevices(deviceData.devices);
        setTemplates(templateData.items);
        if (!deviceId && !form.deviceId && deviceData.devices[0]) {
          setForm((prev) => ({ ...prev, deviceId: deviceData.devices[0].id }));
        }
      })
      .catch((error) => toast.error(errorMessage(error)));
  }, [deviceId, form.deviceId]);

  useEffect(load, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/api/schedules", {
        body: {
          deviceId: form.deviceId,
          phoneNumber: form.phoneNumber,
          body: form.body,
          scheduledAt: new Date(form.scheduledAt).toISOString(),
          templateId: form.templateId || null,
        },
      });
      toast.success("Message scheduled");
      setForm((prev) => ({ ...prev, phoneNumber: "", body: "", scheduledAt: "", templateId: "" }));
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    try {
      await apiFetch(`/api/schedules/${id}`, { method: "DELETE" });
      toast.success("Schedule cancelled");
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Schedule a message</CardTitle>
          <CardDescription>One recipient per job. The device must be connected at send time. Limit: 20 sends per minute.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
            {!deviceId && (
              <div className="grid gap-2">
                <Label>Device</Label>
                <FilterSelect
                  value={form.deviceId}
                  onChange={(value) => setForm({ ...form, deviceId: value })}
                  placeholder="Choose a device"
                  options={devices.map((device) => ({ value: device.id, label: device.name }))}
                />
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="sch-phone">Recipient</Label>
              <Input
                id="sch-phone"
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                placeholder="15551234567"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sch-when">Send at</Label>
              <Input
                id="sch-when"
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label>Template</Label>
              <FilterSelect
                value={form.templateId}
                onChange={(value) => {
                  const template = templates.find((item) => item.id === value);
                  setForm({ ...form, templateId: value, body: template?.body ?? form.body });
                }}
                placeholder="Optional template"
                options={templates.map((item) => ({ value: item.id, label: item.name }))}
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="sch-body">Message</Label>
              <Textarea
                id="sch-body"
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                rows={4}
                required
                maxLength={4096}
              />
            </div>
            <Button type="submit" disabled={busy} className="w-fit">
              {busy ? "Scheduling..." : "Schedule message"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Scheduled messages</CardTitle>
        </CardHeader>
        <CardContent>
          {!items ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : items.length === 0 ? (
            <EmptyState title="Nothing scheduled">Queue a message for later from this page or a device.</EmptyState>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Device</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-nowrap">{formatDate(item.scheduledAt)}</TableCell>
                    <TableCell>{item.deviceName ?? "Device"}</TableCell>
                    <TableCell className="font-mono text-xs">+{item.phoneNumber}</TableCell>
                    <TableCell className="max-w-xs truncate">{item.body}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {item.status}
                      </Badge>
                      {item.error && <p className="mt-1 text-xs text-destructive">{item.error}</p>}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.status === "pending" && (
                        <ConfirmButton
                          variant="ghost"
                          size="sm"
                          title="Cancel this scheduled message?"
                          description="It will not be sent."
                          confirmLabel="Cancel send"
                          onConfirm={() => cancel(item.id)}
                        >
                          Cancel
                        </ConfirmButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
