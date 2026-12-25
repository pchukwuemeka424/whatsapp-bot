import type { Metadata } from "next";
import { PageHeader } from "@/components/page-parts";
import { ProfileForms } from "@/components/profile-forms";
import { Card, CardContent } from "@/components/ui/card";
import { requirePageUser } from "@/lib/session";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requirePageUser();
  return (
    <>
      <PageHeader eyebrow="Account" title="Profile" description="Update how you appear in the console and keep your password current." />
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 py-2">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent font-heading text-lg text-accent-foreground">
            {user.fullName.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="font-medium">{user.fullName}</p>
            <p className="text-sm text-muted-foreground">
              @{user.username} · {user.email} · {user.role.replace("_", " ")}
            </p>
          </div>
        </CardContent>
      </Card>
      <ProfileForms fullName={user.fullName} email={user.email} />
    </>
  );
}
