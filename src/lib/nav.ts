export const BREADCRUMBS: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/devices": "Devices",
  "/devices/new": "Link device",
  "/activity": "Activity",
  "/templates": "Templates",
  "/schedules": "Schedules",
  "/help": "Help",
  "/profile": "Profile",
  "/admin": "Overview",
  "/admin/users": "Users",
  "/admin/activity": "Activity",
  "/admin/devices": "Devices",
  "/admin/blocked-words": "Blocked words",
  "/admin/messages": "Messages",
  "/admin/monitoring": "Monitoring",
  "/admin/audit": "Audit log",
  "/admin/settings": "Settings",
  "/admin/help": "Help",
};

export function crumbsFor(pathname: string): { href: string; label: string }[] {
  const parts = pathname.split("/").filter(Boolean);
  const items: { href: string; label: string }[] = [];
  let href = "";
  for (const [index, part] of parts.entries()) {
    href += `/${part}`;
    const mapped = BREADCRUMBS[href];
    if (mapped) items.push({ href, label: mapped });
    else if (part.length === 36) {
      const parent = parts[index - 1];
      items.push({ href, label: parent === "devices" ? "Device Details" : "Details" });
    }
  }
  return items;
}
