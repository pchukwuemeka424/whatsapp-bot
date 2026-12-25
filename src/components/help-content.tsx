import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const sections = [
  {
    title: "Link a device",
    body: "Open Devices, choose Link device, and give the line a name. On the overview tab, enter your WhatsApp phone number to get a pairing code, then on your phone go to WhatsApp → Settings → Linked devices → Link a device → Link with phone number instead. You can switch to QR code if you prefer to scan. Keep the page open until the status reads Connected.",
  },
  {
    title: "Blocklist and exceptions",
    body: "A blocked number is ignored: messages are not logged and no notice is sent. An exception lets a previously blocked number through. Import a CSV with columns phone, name, reason when you need to add many contacts at once.",
  },
  {
    title: "Word filters",
    body: "Block stops the conversation flow by sending a notice and logging the event. Warn allows the message and notifies the sender. Replace censors the stored copy of the message. Global rules from administrators apply on every device.",
  },
  {
    title: "Send and schedule",
    body: "The device must be connected before it can send. Each device can send 20 messages per minute. Templates fill the composer. Schedules send one recipient at a time at the chosen time; pending items can be cancelled.",
  },
  {
    title: "Activity and alerts",
    body: "The activity feed combines device status, messages and filter events. The bell collects disconnects, session errors, schedule failures and a capped digest of filter activity.",
  },
];

export function HelpContent({ admin = false }: { admin?: boolean }) {
  return (
    <div className="grid gap-4">
      {sections.map((section) => (
        <Card key={section.title}>
          <CardHeader>
            <CardTitle>{section.title}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-7 text-muted-foreground">{section.body}</CardContent>
        </Card>
      ))}
      {admin && (
        <Card>
          <CardHeader>
            <CardTitle>Admin tools</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-7 text-muted-foreground">
            Use Users to activate accounts and, as a super admin, change roles. Activity shows messages, filter events and
            device status for every account. Devices can be restarted or removed for any owner. Blocked words on the admin
            page become global rules. Monitoring shows engine health; Audit records administrative actions. Settings
            control registration, device limits, logging and default notices.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
