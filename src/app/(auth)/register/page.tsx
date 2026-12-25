import type { Metadata } from "next";
import { connection } from "next/server";
import { getSettings } from "@/lib/settings";
import { RegisterForm } from "../auth-forms";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  await connection();
  const { registrationOpen } = await getSettings();
  return <RegisterForm registrationOpen={registrationOpen} />;
}
