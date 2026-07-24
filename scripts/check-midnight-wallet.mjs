#!/usr/bin/env bun
// Wallet doctor. Reads MIDNIGHT_WALLET_SEED from the shell env — NEVER accept
// a seed phrase from stdin, chat, or a file. Prints ONLY public addresses.

const SEED = process.env.MIDNIGHT_WALLET_SEED;
if (!SEED) {
  console.error("Set MIDNIGHT_WALLET_SEED in your shell env (never inline).");
  process.exit(1);
}
if (!/^[0-9a-f]{64}$/i.test(SEED)) {
  console.error("MIDNIGHT_WALLET_SEED must be 64 hex chars (32 bytes).");
  process.exit(1);
}

let WalletBuilder, setNetworkId, NetworkId;
try {
  ({ WalletBuilder } = await import("@midnight-ntwrk/wallet"));
  ({ setNetworkId } = await import("@midnight-ntwrk/midnight-js-network-id"));
  ({ NetworkId } = await import("@midnight-ntwrk/zswap"));
} catch (e) {
  console.error("Install Midnight wallet deps first (see scripts/deploy-midnight.mjs).");
  console.error(" ", e.message);
  process.exit(1);
}

const NET = (process.env.VITE_NETWORK_ID ?? "undeployed").toLowerCase();
const NETWORK_ID_STR = {
  undeployed: "undeployed",
  preview: "preview",
  preprod: "preprod",
  mainnet: "mainnet",
}[NET] ?? NET;
const NETWORK_ID = {
  undeployed: NetworkId.Undeployed,
  preview: NetworkId.Undeployed,
  preprod: NetworkId.TestNet,
  mainnet: NetworkId.MainNet,
}[NET];
setNetworkId(NETWORK_ID_STR);

const wallet = await WalletBuilder.buildFromSeed(
  process.env.VITE_INDEXER_URL ?? "http://localhost:8088/api/v4/graphql",
  process.env.VITE_INDEXER_WS_URL ?? "ws://localhost:8088/api/v4/graphql/ws",
  process.env.VITE_PROOF_SERVER_URL ?? "http://localhost:6300",
  process.env.VITE_NODE_WS ?? "ws://localhost:9944",
  SEED,
  NETWORK_ID,
);
wallet.start();
await new Promise((r) => setTimeout(r, 12000));

const s = wallet.state();
console.log(JSON.stringify({
  network: NET,
  coinPublicKey: s.coinPublicKey,
  unshielded: s.address,
  balances: s.balances,
}, null, 2));
process.exit(0);
