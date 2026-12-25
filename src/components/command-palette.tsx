"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { apiFetch } from "@/lib/client/api";
import type { DeviceDTO } from "@/lib/types";

interface PaletteItem {
  href: string;
  label: string;
  group: string;
}

export function CommandPalette({
  items,
  deviceBase,
}: {
  items: PaletteItem[];
  deviceBase: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [devices, setDevices] = useState<DeviceDTO[]>([]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    apiFetch<{ devices: DeviceDTO[] }>("/api/devices")
      .then((data) => setDevices(data.devices))
      .catch(() => setDevices([]));
  }, [open]);

  const deviceItems = useMemo(
    () => devices.map((device) => ({ href: `${deviceBase}/${device.id}`, label: device.name, group: "Devices" })),
    [devices, deviceBase],
  );

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted md:flex md:h-10 md:w-full md:min-w-0 md:gap-2 md:rounded-full md:border md:border-border/80 md:bg-muted/70 md:px-4 md:text-sm md:hover:bg-muted"
      >
        <Search className="size-3.5" />
        <span className="sr-only md:hidden">Search</span>
        <span className="hidden min-w-0 flex-1 truncate text-left md:inline">Search devices, messages, templates...</span>
        <kbd className="hidden rounded-md border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground md:inline">⌘K</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="overflow-hidden p-0 sm:max-w-lg" showCloseButton={false}>
          <Command className="rounded-xl">
            <div className="flex items-center border-b px-3">
              <Search className="size-4 text-muted-foreground" />
              <Command.Input
                placeholder="Search devices, messages, templates..."
                className="h-11 w-full bg-transparent px-2 text-sm outline-none"
              />
            </div>
            <Command.List className="max-h-80 overflow-y-auto p-2">
              <Command.Empty className="px-2 py-6 text-center text-sm text-muted-foreground">No matches.</Command.Empty>
              {["Pages", "Devices"].map((group) => {
                const groupItems = [...items, ...deviceItems].filter((item) => item.group === group);
                if (groupItems.length === 0) return null;
                return (
                  <Command.Group key={group} heading={group}>
                    {groupItems.map((item) => (
                      <Command.Item
                        key={item.href}
                        value={`${item.group} ${item.label}`}
                        onSelect={() => go(item.href)}
                        className="cursor-pointer rounded-md px-2 py-2 text-sm data-[selected=true]:bg-muted"
                      >
                        {item.label}
                      </Command.Item>
                    ))}
                  </Command.Group>
                );
              })}
            </Command.List>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
