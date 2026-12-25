"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Ban,
  BookOpen,
  CalendarClock,
  ChevronDown,
  FileClock,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  Plus,
  Settings,
  ShieldCheck,
  Smartphone,
  User,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { logoutAction } from "@/app/(auth)/actions";
import { CommandPalette } from "@/components/command-palette";
import { Logo } from "@/components/logo";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { crumbsFor } from "@/lib/nav";
import { cn } from "@/lib/utils";

const NAV = {
  user: [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/devices", label: "Devices", icon: Smartphone },
    { href: "/templates", label: "Templates", icon: FileText },
    { href: "/schedules", label: "Schedules", icon: CalendarClock },
    { href: "/help", label: "Help", icon: BookOpen },
    { href: "/profile", label: "Profile", icon: User },
  ],
  admin: [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/activity", label: "Activity", icon: Activity },
    { href: "/admin/devices", label: "Devices", icon: Smartphone },
    { href: "/admin/blocked-words", label: "Blocked words", icon: Ban },
    { href: "/admin/messages", label: "Messages", icon: MessagesSquare },
    { href: "/admin/monitoring", label: "Monitoring", icon: Activity },
    { href: "/admin/audit", label: "Audit log", icon: FileClock },
    { href: "/admin/settings", label: "Settings", icon: Settings },
    { href: "/admin/help", label: "Help", icon: BookOpen },
  ],
};

interface AppShellProps {
  variant: "user" | "admin";
  user: { id: string; fullName: string; email: string; role: string };
  children: React.ReactNode;
}

export function AppShell({ variant, user, children }: AppShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isAdmin = user.role === "admin" || user.role === "super_admin";
  const items = NAV[variant];
  const crumbs = crumbsFor(pathname);
  const initial = user.fullName.trim().slice(0, 1).toUpperCase() || "U";
  const firstName = user.fullName.split(" ")[0] || user.fullName;

  const paletteItems = useMemo(
    () =>
      items.map((item) => ({
        href: item.href,
        label: item.label,
        group: "Pages",
      })),
    [items],
  );

  const isActive = (href: string) =>
    href === "/admin" || href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const nav = (
    <nav className="grid gap-1">
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={() => setOpen(false)}
          className={cn(
            "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            isActive(href) && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
          )}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
      {isAdmin && (
        <Link
          href={variant === "admin" ? "/dashboard" : "/admin"}
          onClick={() => setOpen(false)}
          className="mt-4 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
        >
          {variant === "admin" ? <LayoutDashboard className="size-4" /> : <ShieldCheck className="size-4" />}
          {variant === "admin" ? "My devices" : "Admin console"}
        </Link>
      )}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col gap-5 border-r border-sidebar-border bg-sidebar px-4 py-5 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-1">
          <Logo href={variant === "admin" ? "/admin" : "/dashboard"} />
          <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X />
          </Button>
        </div>
        {variant === "admin" && (
          <span className="w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">Admin</span>
        )}
        {variant === "user" && (
          <Link
            href="/devices/new"
            onClick={() => setOpen(false)}
            className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" />
            Link Device
          </Link>
        )}
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="grid gap-3 border-t border-sidebar-border pt-4">
          <div className="flex items-center gap-2.5 px-1">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              {initial}
            </span>
            <div className="grid min-w-0 text-sm">
              <span className="truncate font-medium">{user.fullName}</span>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
            </div>
          </div>
          <form action={logoutAction}>
            <Button type="submit" variant="outline" size="sm" className="h-9 w-full rounded-full">
              <LogOut />
              Sign out
            </Button>
          </form>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 border-b border-border/80 bg-background/90 px-4 py-3 backdrop-blur md:grid-cols-[minmax(14rem,1fr)_minmax(12rem,22rem)_auto] md:gap-3 md:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu />
            </Button>
            <div className="md:hidden">
              <Logo compact />
            </div>
            <nav className="hidden min-w-0 items-center gap-2 text-sm text-foreground md:flex">
              <LayoutDashboard className="size-4 text-muted-foreground" />
              {crumbs.map((crumb, index) => (
                <span key={crumb.href} className="flex items-center gap-1.5">
                  {index > 0 && <span className="text-muted-foreground">/</span>}
                  <Link
                    href={crumb.href}
                    className={cn("truncate hover:text-foreground", index === crumbs.length - 1 ? "font-medium" : "text-muted-foreground")}
                  >
                    {crumb.label}
                  </Link>
                </span>
              ))}
            </nav>
          </div>
          <div className="min-w-0 justify-self-center md:w-full">
            <CommandPalette items={paletteItems} deviceBase={variant === "admin" ? "/admin/devices" : "/devices"} />
          </div>
          <div className="flex items-center justify-end gap-1">
            <NotificationBell userId={user.id} />
            <ThemeToggle />
            <Link
              href={variant === "admin" ? "/admin/settings" : "/profile"}
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Settings"
            >
              <Settings className="size-4" />
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className="hidden h-9 items-center gap-2 rounded-full px-1.5 pr-2 text-sm font-medium hover:bg-muted sm:inline-flex"
                  />
                }
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {initial}
                </span>
                {firstName}
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem render={<Link href="/profile" />}>Profile</DropdownMenuItem>
                <DropdownMenuItem render={<Link href={variant === "admin" ? "/admin/help" : "/help"} />}>Help</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<button type="button" className="w-full" onClick={() => logoutAction()} />}>
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
