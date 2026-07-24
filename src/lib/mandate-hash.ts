/**
 * Deterministic browser-side hashing helpers for the AP2 CartMandate.
 * Uses SubtleCrypto — no @midnight-ntwrk/* imports so this stays SSR-safe.
 */

function toHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export type CartMandate = {
  version: "ap2.cart-mandate/v1";
  choreoId: string;
  choreoTitle: string;
  seller: string;
  buyer: string;
  amountUSDC: number;
  licenseScope: "performance" | "sync" | "commercial";
  supersedes?: string | null;
  createdAt: string;
};

export async function hashMandate(m: CartMandate): Promise<string> {
  const canonical = JSON.stringify(m, Object.keys(m).sort());
  const enc = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest("SHA-256", enc);
  return toHex(digest);
}

export function shortHash(h: string, n = 8) {
  return h.length > n * 2 + 3 ? `${h.slice(0, n)}…${h.slice(-n)}` : h;
}
