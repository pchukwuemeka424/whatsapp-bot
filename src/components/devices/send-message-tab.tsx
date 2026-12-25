"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { FilterSelect } from "@/components/filter-select";
import { SchedulesManager } from "@/components/schedules-manager";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/client/api";
import type { MessageTemplateDTO } from "@/lib/types";

export function SendMessageTab({ deviceId, connected }: { deviceId: string; connected: boolean }) {
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [templates, setTemplates] = useState<MessageTemplateDTO[]>([]);
  const [templateId, setTemplateId] = useState("");

  useEffect(() => {
    apiFetch<{ items: MessageTemplateDTO[] }>("/api/templates")
      .then((data) => setTemplates(data.items))
      .catch(() => setTemplates([]));
  }, []);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiFetch(`/api/devices/${deviceId}/messages`, { body: { to, message } });
      toast.success("Message sent");
      setMessage("");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Send a message</CardTitle>
          <CardDescription>Send a text from this device to one WhatsApp number. Limit: 20 messages per minute.</CardDescription>
        </CardHeader>
        <CardContent>
          {!connected && (
            <Alert className="mb-4">
              <AlertDescription>The device must be connected before it can send messages.</AlertDescription>
            </Alert>
          )}
          <form onSubmit={send} className="grid gap-4">
            <div className="grid gap-2">
              <Label>Template</Label>
              <FilterSelect
                value={templateId}
                onChange={(value) => {
                  setTemplateId(value);
                  const template = templates.find((item) => item.id === value);
                  if (template) setMessage(template.body);
                }}
                placeholder="Optional template"
                options={templates.map((item) => ({ value: item.id, label: item.name }))}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="send-to">Recipient number</Label>
              <Input id="send-to" placeholder="e.g. 15551234567" value={to} onChange={(e) => setTo(e.target.value)} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="send-message">Message</Label>
              <Textarea
                id="send-message"
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={4096}
                required
              />
              <span className="text-right text-xs text-muted-foreground">{message.length} / 4096</span>
            </div>
            <Button type="submit" disabled={!connected || busy} className="w-fit">
              <Send />
              {busy ? "Sending..." : "Send message"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <SchedulesManager deviceId={deviceId} />
    </div>
  );
}
