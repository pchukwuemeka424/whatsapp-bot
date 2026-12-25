"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAction, registerAction, type AuthFormState } from "./actions";

function Field({
  label,
  hint,
  ...props
}: { label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={props.id}>{label}</Label>
      <Input required {...props} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function PasswordField({
  label,
  ...props
}: { label: string } & React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  return (
    <div className="grid gap-2">
      <Label htmlFor={props.id}>{label}</Label>
      <div className="relative">
        <Input required {...props} type={show ? "text" : "password"} className="pr-9" />
        <button
          type="button"
          className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground"
          onClick={() => setShow((value) => !value)}
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  );
}

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(loginAction, {});
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="font-heading text-2xl">Sign in</CardTitle>
        <CardDescription>Use your email or username to open the console.</CardDescription>
      </CardHeader>
      <form action={action}>
        <CardContent className="grid gap-4">
          {state.error && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <input type="hidden" name="callbackUrl" value={callbackUrl ?? "/"} />
          <Field id="identifier" name="identifier" label="Email or username" autoComplete="username" autoFocus />
          <PasswordField id="password" name="password" label="Password" autoComplete="current-password" />
        </CardContent>
        <CardFooter className="mt-4 flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Signing in..." : "Sign in"}
          </Button>
          <p className="text-sm text-muted-foreground">
            No account?{" "}
            <Link href="/register" className="text-primary underline-offset-4 hover:underline">
              Create one
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}

export function RegisterForm({ registrationOpen }: { registrationOpen: boolean }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(registerAction, {});
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="font-heading text-2xl">Create an account</CardTitle>
        <CardDescription>Start linking WhatsApp devices in a few minutes.</CardDescription>
      </CardHeader>
      {registrationOpen ? (
        <form action={action}>
          <CardContent className="grid gap-4">
            {state.error && (
              <Alert variant="destructive">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}
            <Field id="fullName" name="fullName" label="Full name" autoComplete="name" minLength={2} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="username" name="username" label="Username" autoComplete="username" minLength={3} hint="Letters, numbers, dots, dashes." />
              <Field id="email" name="email" label="Email" type="email" autoComplete="email" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <PasswordField id="password" name="password" label="Password" autoComplete="new-password" minLength={8} />
              <PasswordField
                id="confirmPassword"
                name="confirmPassword"
                label="Confirm password"
                autoComplete="new-password"
                minLength={8}
              />
            </div>
            <p className="text-xs text-muted-foreground">Passwords must be at least 8 characters.</p>
          </CardContent>
          <CardFooter className="mt-4 flex flex-col gap-3">
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Creating account..." : "Create account"}
            </Button>
            <p className="text-sm text-muted-foreground">
              Already registered?{" "}
              <Link href="/login" className="text-primary underline-offset-4 hover:underline">
                Sign in
              </Link>
            </p>
          </CardFooter>
        </form>
      ) : (
        <CardContent className="grid gap-4">
          <Alert>
            <AlertDescription>Registration is currently closed. Contact an administrator for access.</AlertDescription>
          </Alert>
          <Link href="/login" className="text-sm text-primary underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        </CardContent>
      )}
    </Card>
  );
}
