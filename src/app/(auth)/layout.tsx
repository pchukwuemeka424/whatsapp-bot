import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-primary px-10 py-10 text-primary-foreground lg:flex">
        <Logo href="/" inverted />
        <div className="grid max-w-md gap-4">
          <h1 className="font-heading text-4xl leading-tight font-semibold">A quieter way to run WhatsApp lines.</h1>
          <p className="text-sm leading-7 text-primary-foreground/80">
            Link devices, keep blocklists current, and review filter events without hopping between phones.
          </p>
        </div>
        <p className="text-xs text-primary-foreground/70">Authorized accounts only.</p>
      </aside>
      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-between px-6 py-4 lg:justify-end">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
              Back to home
            </Link>
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center px-4 py-10">{children}</main>
      </div>
    </div>
  );
}
