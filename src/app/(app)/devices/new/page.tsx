import type { Metadata } from "next";
import Link from "next/link";
import { AddDeviceForm } from "@/components/devices/add-device-form";
import { PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePageUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { countUserDevices, isAdminRole } from "@/models";

export const metadata: Metadata = { title: "Link device" };

export default async function NewDevicePage() {
  const user = await requirePageUser();
  const [{ maxDevicesPerUser }, count] = await Promise.all([getSettings(), countUserDevices(user.id)]);
  const atLimit = count >= maxDevicesPerUser && !isAdminRole(user.role);

  return (
    <>
      <PageHeader
        eyebrow="Devices"
        title="Link a new device"
        description="Name the line first. The next screen asks for your WhatsApp phone number to connect."
      />
      {atLimit ? (
        <Alert>
          <AlertDescription>
            You have reached the limit of {maxDevicesPerUser} devices. Remove one from{" "}
            <Link href="/devices" className="underline">
              Devices
            </Link>{" "}
            to link another.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <AddDeviceForm />
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>On your phone</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm leading-6 text-muted-foreground">
              <p>1. Open WhatsApp.</p>
              <p>2. Go to Settings, then Linked devices.</p>
              <p>3. Tap Link a device, then Link with phone number instead, and enter the pairing code.</p>
              <p>You can switch to QR code on the next screen if you prefer to scan.</p>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
