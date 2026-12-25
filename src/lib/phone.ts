/** Strips a WhatsApp JID (`123@c.us`, `123:4@s.whatsapp.net`) or formatted number down to digits. */
export function normalizePhone(value: string): string {
  const user = value.split("@")[0]?.split(":")[0] ?? "";
  return user.replace(/\D/g, "");
}

export function isValidPhone(value: string): boolean {
  return /^\d{7,15}$/.test(normalizePhone(value));
}
