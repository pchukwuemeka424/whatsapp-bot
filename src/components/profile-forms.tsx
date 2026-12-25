"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, errorMessage } from "@/lib/client/api";

export function ProfileForms({ fullName, email }: { fullName: string; email: string }) {
  const router = useRouter();
  const [profile, setProfile] = useState({ fullName, email });
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [busy, setBusy] = useState<"profile" | "password" | null>(null);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setBusy("profile");
    try {
      await apiFetch("/api/profile", { method: "PATCH", body: profile });
      toast.success("Profile updated");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setBusy("password");
    try {
      await apiFetch("/api/profile", { body: passwords });
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Password changed");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Account details</CardTitle>
          <CardDescription>Your name and sign-in email.</CardDescription>
        </CardHeader>
        <form onSubmit={saveProfile}>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="p-name">Full name</Label>
              <Input id="p-name" value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-email">Email</Label>
              <Input id="p-email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} required />
            </div>
          </CardContent>
          <CardFooter className="mt-4">
            <Button type="submit" disabled={busy !== null}>
              {busy === "profile" ? "Saving..." : "Save changes"}
            </Button>
          </CardFooter>
        </form>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
          <CardDescription>At least 8 characters.</CardDescription>
        </CardHeader>
        <form onSubmit={changePassword}>
          <CardContent className="grid gap-4">
            {(["currentPassword", "newPassword", "confirmPassword"] as const).map((field) => (
              <div key={field} className="grid gap-2">
                <Label htmlFor={`p-${field}`}>
                  {{ currentPassword: "Current password", newPassword: "New password", confirmPassword: "Confirm new password" }[field]}
                </Label>
                <Input
                  id={`p-${field}`}
                  type="password"
                  value={passwords[field]}
                  onChange={(e) => setPasswords({ ...passwords, [field]: e.target.value })}
                  autoComplete={field === "currentPassword" ? "current-password" : "new-password"}
                  required
                />
              </div>
            ))}
          </CardContent>
          <CardFooter className="mt-4">
            <Button type="submit" disabled={busy !== null}>
              {busy === "password" ? "Updating..." : "Update password"}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
