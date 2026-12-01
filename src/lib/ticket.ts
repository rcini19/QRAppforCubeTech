import crypto from "crypto";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 chars, no ambiguous 0/O/1/I

export function deriveEventPrefix(title: string): string {
  const words = title
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter((w) => /[a-zA-Z]/.test(w));

  if (words.length >= 3) {
    return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
  }
  if (words.length === 2) {
    return (words[0].slice(0, 2) + words[1][0]).toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 3).toUpperCase().padEnd(3, "X");
  }
  return "EVT";
}

/**
 * Generates an unguessable, cryptographically random ticket code:
 * e.g. CDM-7K3P9Q2X8M4R (60 bits of entropy — resistant to guessing/enumeration).
 */
export function generateTicketCode(eventTitle: string): string {
  const prefix = deriveEventPrefix(eventTitle);
  const bytes = crypto.randomBytes(12);
  let randomPart = "";
  for (let i = 0; i < 12; i++) {
    randomPart += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `${prefix}-${randomPart}`;
}
