/**
 * Normalizes Venezuelan local numbers (e.g. "0424-1234567", "0412 123 4567",
 * "4241234567", "+58 0424 1234567") to WhatsApp E.164 digits ("584241234567"),
 * while still preserving already-formatted international numbers.
 */
export function normalizeVeWhatsAppPhone(input: string): string {
  let digits = String(input || "").replace(/[^\d]/g, "");
  if (!digits) return "";

  // Venezuelan local with leading 0 (e.g. 04241234567 -> 584241234567)
  if (digits.startsWith("0") && (digits.length === 10 || digits.length === 11)) {
    return "58" + digits.slice(1);
  }

  // Venezuelan mobile/landline without leading 0 (e.g. 4241234567 -> 584241234567)
  if (digits.length === 10 && (digits.startsWith("4") || digits.startsWith("2"))) {
    return "58" + digits;
  }

  // Venezuelan with accidental trunk 0 after 58 (e.g. 5804241234567 -> 584241234567)
  if (digits.startsWith("580") && digits.length === 13) {
    return "58" + digits.slice(3);
  }

  return digits;
}
