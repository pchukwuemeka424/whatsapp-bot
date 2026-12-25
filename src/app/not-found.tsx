import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 p-8 text-center">
      <Logo />
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">404</p>
      <h1 className="font-heading text-3xl font-semibold">Page not found</h1>
      <p className="max-w-md text-muted-foreground">The page you are looking for does not exist or you do not have access to it.</p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        Go home
      </Link>
    </main>
  );
}
