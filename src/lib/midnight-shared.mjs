// Shared constants — MUST stay identical across the deploy script AND the
// undeployed server-append route. Mismatch = RpcError 1010 / Custom error 117.
import { createHash } from "node:crypto";

export const GENESIS_SEED =
  "0000000000000000000000000000000000000000000000000000000000000002";

/** LevelDB store name — same in deploy + server-append. */
export const PRIVATE_STATE_STORE = "rebalance-dance-priv";

/** Stable private-state id so findDeployedContract can reload buyerSecret. */
export const PRIVATE_STATE_ID = "rebalance-dance-deployer";

/** ≥3 of {upper, lower, digit, symbol} — midnight-js password policy. */
export const PRIVATE_STORAGE_PASSWORD = "Choreo-Kits-Local-2026!";

/** Domain separator used on-chain in MandateVault.compact. */
export const BUYER_DOMAIN = "ap2:buyer:v1";

/** Deterministic 32-byte buyer witness secret (same for deploy + append). */
export function getBuyerSecret(seedHex = GENESIS_SEED) {
  return new Uint8Array(
    createHash("sha256")
      .update("ap2:buyer-secret:v1:")
      .update(Buffer.from(seedHex, "hex"))
      .digest(),
  );
}

/** Left-pad / truncate UTF-8 to exactly 32 bytes (Compact `pad(32, …)`). */
export function padBytes32(s) {
  const out = new Uint8Array(32);
  const enc = new TextEncoder().encode(s);
  out.set(enc.subarray(0, 32));
  return out;
}

export function hexToBytes32(hex) {
  const h = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (!/^[0-9a-fA-F]{64}$/.test(h)) {
    throw new Error(`expected 32-byte hex, got ${hex.slice(0, 20)}…`);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToHex(bytes) {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}
