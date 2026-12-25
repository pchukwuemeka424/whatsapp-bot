import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { getCurrentUser } from "@/lib/session";
import { isAdminRole } from "@/models";

const steps = [
  { n: "01", title: "Create a workspace account", text: "Register with email, then open the console. Each account keeps its own devices, logs and filters." },
  { n: "02", title: "Link WhatsApp", text: "Name the device, then scan a live QR code or enter a pairing code from WhatsApp Linked devices." },
  { n: "03", title: "Set the rules", text: "Block numbers, allow exceptions, and decide whether flagged words are blocked, warned or censored in logs." },
  { n: "04", title: "Watch the line", text: "Follow connection status, message history, filter events and scheduled sends from one place." },
];

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) redirect(isAdminRole(user.role) ? "/admin" : "/dashboard");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
            Sign in
          </Link>
          <Link href="/register" className={buttonVariants()}>
            Get started
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-6 py-10 md:py-16">
        <section className="grid items-end gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">WhatsApp operations console</p>
            <h1 className="font-heading max-w-3xl text-4xl leading-tight font-semibold tracking-tight sm:text-6xl">
              Keep every linked WhatsApp line under one calm desk.
            </h1>
            <p className="max-w-xl text-lg leading-8 text-muted-foreground">
              Relay is a multi-user console for device linking, contact blocklists, content filters, message history and
              scheduled sends. Built for support desks and small teams that need a record of what happened.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/register" className={buttonVariants({ size: "lg" })}>
                Create an account
              </Link>
              <Link href="/login" className={buttonVariants({ size: "lg", variant: "outline" })}>
                Sign in
              </Link>
            </div>
          </div>
          <aside className="rounded-2xl border bg-card p-6 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Inside the console</p>
            <ul className="mt-4 grid gap-4 text-sm leading-6">
              <li>
                <span className="font-medium">Live device status.</span> QR codes, pairing and reconnects update without a refresh.
              </li>
              <li>
                <span className="font-medium">Per-device rules.</span> Blocklists, exceptions and word filters stay with the line they belong to.
              </li>
              <li>
                <span className="font-medium">Operator trail.</span> Message logs, filter events and admin actions remain searchable.
              </li>
            </ul>
          </aside>
        </section>

        <section className="grid gap-8">
          <div className="grid gap-2">
            <h2 className="font-heading text-3xl font-semibold">How a line goes live</h2>
            <p className="max-w-2xl text-muted-foreground">Four steps from an empty account to a monitored WhatsApp session.</p>
          </div>
          <ol className="grid gap-4 md:grid-cols-2">
            {steps.map((step) => (
              <li key={step.n} className="rounded-2xl border bg-card p-6">
                <p className="font-mono text-xs text-primary">{step.n}</p>
                <h3 className="mt-3 font-heading text-xl font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>Relay Console for WhatsApp device operations.</span>
          <span>Use only with accounts you are authorized to manage.</span>
        </div>
      </footer>
    </div>
  );
}
