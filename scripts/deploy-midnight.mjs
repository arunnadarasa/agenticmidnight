#!/usr/bin/env bun
// Deploys the compiled Compact contract to the target network and writes
// src/data/midnight-contract.<network>.json so the app can hydrate on boot.
//
// Follows Midnight docs (configure-providers) + midnight-local-dev patterns:
//   WalletFacade via MidnightWalletProvider, WebSocket polyfill, DUST fees,
//   genesis seed 0x…002 on undeployed.
//
// Install (once):
//   bun add @midnight-ntwrk/midnight-js-contracts@4.1.1 \
//           @midnight-ntwrk/midnight-js-network-id@4.1.1 \
//           @midnight-ntwrk/midnight-js-types@4.1.1 \
//           @midnight-ntwrk/midnight-js-http-client-proof-provider@4.1.1 \
//           @midnight-ntwrk/midnight-js-indexer-public-data-provider@4.1.1 \
//           @midnight-ntwrk/midnight-js-node-zk-config-provider@4.1.1 \
//           @midnight-ntwrk/midnight-js-level-private-state-provider@4.1.1 \
//           @midnight-ntwrk/midnight-js-utils@4.1.1 \
//           @midnight-ntwrk/testkit-js@4.1.1 \
//           @midnight-ntwrk/wallet-sdk@1.2.0 \
//           @midnight-ntwrk/ledger-v8@8.1.0 \
//           ws pino bip39
//
// Then:
//   compact compile contracts/MandateVault.compact contracts/managed/mandate-vault
//   rm -rf public/contract && mkdir -p public/contract && \
//     cp -r contracts/managed/mandate-vault/{keys,zkir,contract} public/contract/
//   bun scripts/midnight-standalone.mjs up
//   VITE_NETWORK_ID=undeployed bun scripts/deploy-midnight.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket } from "ws";
import {
  GENESIS_SEED,
  PRIVATE_STATE_ID,
  PRIVATE_STATE_STORE,
  PRIVATE_STORAGE_PASSWORD,
  BUYER_DOMAIN,
  getBuyerSecret,
  padBytes32,
  bytesToHex,
} from "../src/lib/midnight-shared.mjs";

// GraphQL subscriptions need a WebSocket implementation in Node.
globalThis.WebSocket = WebSocket;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const NET = process.env.VITE_NETWORK_ID ?? "undeployed";

let setNetworkId,
  deployContract,
  httpClientProofProvider,
  indexerPublicDataProvider,
  NodeZkConfigProvider,
  levelPrivateStateProvider,
  Contract,
  CompiledContract,
  MidnightWalletProvider,
  NetworkId,
  pino;

try {
  ({ setNetworkId } = await import("@midnight-ntwrk/midnight-js-network-id"));
  ({ NetworkId } = await import("@midnight-ntwrk/wallet-sdk"));
  ({ deployContract } = await import("@midnight-ntwrk/midnight-js-contracts"));
  ({ httpClientProofProvider } = await import(
    "@midnight-ntwrk/midnight-js-http-client-proof-provider"
  ));
  ({ indexerPublicDataProvider } = await import(
    "@midnight-ntwrk/midnight-js-indexer-public-data-provider"
  ));
  ({ NodeZkConfigProvider } = await import(
    "@midnight-ntwrk/midnight-js-node-zk-config-provider"
  ));
  ({ levelPrivateStateProvider } = await import(
    "@midnight-ntwrk/midnight-js-level-private-state-provider"
  ));
  ({ CompiledContract } = await import(
    "@midnight-ntwrk/midnight-js-protocol/compact-js"
  ));
  ({ MidnightWalletProvider } = await import("@midnight-ntwrk/testkit-js"));
  ({ default: pino } = await import("pino"));
  const contractJs = path.resolve(
    __dirname,
    "..",
    "public/contract/contract/index.js",
  );
  const contractCjs = path.resolve(
    __dirname,
    "..",
    "public/contract/contract/index.cjs",
  );
  const contractEntry = fs.existsSync(contractJs) ? contractJs : contractCjs;
  const mod = await import(contractEntry);
  Contract = mod.Contract ?? mod.default?.Contract;
  if (!Contract) throw new Error(`Contract export not found in ${contractEntry}`);
} catch (e) {
  console.error("Missing Midnight dependency or compiled contract artefacts.\n");
  console.error("  ", e.message);
  console.error("\nRun the setup shown at the top of this file, then retry.");
  process.exit(1);
}

const NETWORK_ID_STR = {
  undeployed: "undeployed",
  preview: "preview",
  preprod: "preprod",
  mainnet: "mainnet",
}[NET] ?? NET;

// wallet-sdk re-exports a namespace: NetworkId.NetworkId.Undeployed (not NetworkId.Undeployed).
const WalletNetworkId = NetworkId?.NetworkId ?? NetworkId;
const WALLET_NETWORK_ID = {
  undeployed: WalletNetworkId.Undeployed,
  preview: WalletNetworkId.Preview,
  preprod: WalletNetworkId.PreProd,
  mainnet: WalletNetworkId.MainNet,
}[NET];

if (WALLET_NETWORK_ID == null) {
  console.error(`Unknown VITE_NETWORK_ID=${NET}`);
  process.exit(1);
}

setNetworkId(NETWORK_ID_STR);

const INDEXER_URL =
  process.env.VITE_INDEXER_URL ?? "http://localhost:8088/api/v4/graphql";
const INDEXER_WS_URL =
  process.env.VITE_INDEXER_WS_URL ?? "ws://localhost:8088/api/v4/graphql/ws";
const PROOF_SERVER_URL =
  process.env.VITE_PROOF_SERVER_URL ?? "http://localhost:6300";
const NODE_HTTP = process.env.VITE_NODE_URL ?? "http://localhost:9944";
const NODE_WS = process.env.VITE_NODE_WS ?? "ws://localhost:9944";

const contractName = process.env.MIDNIGHT_CONTRACT ?? "mandate-vault";
const ZK_CONFIG_PATH = path.resolve(
  __dirname,
  "..",
  "contracts",
  "managed",
  contractName,
);
if (!fs.existsSync(ZK_CONFIG_PATH)) {
  console.error(`Missing ${ZK_CONFIG_PATH}. Run compact compile first.`);
  process.exit(1);
}

// lovable-midnight skill: standalone genesis funds seed …0002 (NOT …0001).
const SEED =
  NET === "undeployed"
    ? (process.env.MIDNIGHT_WALLET_SEED ?? GENESIS_SEED)
    : process.env.MIDNIGHT_WALLET_SEED;
if (!SEED) {
  console.error("Set MIDNIGHT_WALLET_SEED for non-undeployed deploys.");
  process.exit(1);
}

// ≥3 of {upper, lower, digit, symbol} — midnight-js password policy (shared const)
const deployerSecret = getBuyerSecret(SEED);
const logger = pino({ level: process.env.DEBUG_LEVEL ?? "info" });

const envConfig = {
  walletNetworkId: WALLET_NETWORK_ID,
  networkId: NETWORK_ID_STR,
  indexer: INDEXER_URL,
  indexerWS: INDEXER_WS_URL,
  node: NODE_HTTP,
  nodeWS: NODE_WS,
  proofServer: PROOF_SERVER_URL,
  faucet: undefined,
};

console.log("Building MidnightWalletProvider (WalletFacade)…");
const walletProvider = await MidnightWalletProvider.build(
  logger,
  envConfig,
  SEED,
);

console.log("Starting wallet (sync + funds/DUST)…");
try {
  await walletProvider.start(true);
} catch (e) {
  console.error("Wallet start failed:", e.message);
  console.error(
    "On undeployed, use genesis seed …0002 (lovable-midnight skill) with a healthy local stack.",
  );
  process.exit(1);
}

const accountId = walletProvider.unshieldedKeystore
  .getBech32Address()
  .asString();

const zkConfigProvider = new NodeZkConfigProvider(ZK_CONFIG_PATH);
const privateStateProvider = levelPrivateStateProvider({
  privateStateStoreName: PRIVATE_STATE_STORE,
  signingKeyStoreName: `${PRIVATE_STATE_STORE}-signing-keys`,
  accountId,
  privateStoragePasswordProvider: () => PRIVATE_STORAGE_PASSWORD,
});

const providers = {
  privateStateProvider,
  publicDataProvider: indexerPublicDataProvider(INDEXER_URL, INDEXER_WS_URL),
  zkConfigProvider,
  proofProvider: httpClientProofProvider(PROOF_SERVER_URL, zkConfigProvider),
  walletProvider,
  midnightProvider: walletProvider,
};

let compiledContract = CompiledContract.make("mandate-vault", Contract);
compiledContract = CompiledContract.withWitnesses(compiledContract, {
  buyerSecret: ({ privateState }) => [privateState, privateState.buyerSecret],
});
compiledContract = CompiledContract.withCompiledFileAssets(
  compiledContract,
  ZK_CONFIG_PATH,
);

const initialPrivateState = { buyerSecret: deployerSecret };

let deployed;
for (let i = 0; i < 8; i++) {
  try {
    console.log(`Deploy attempt ${i + 1}…`);
    deployed = await deployContract(providers, {
      compiledContract,
      privateStateId: PRIVATE_STATE_ID,
      initialPrivateState,
    });
    break;
  } catch (e) {
    if (i === 7) throw e;
    console.warn(`Deploy attempt ${i + 1} failed: ${e.message}. Retrying in 10s…`);
    await new Promise((r) => setTimeout(r, 10000));
  }
}

const { persistentHash, CompactTypeVector, CompactTypeBytes } = await import(
  "@midnight-ntwrk/compact-runtime"
);
const buyerPk = persistentHash(new CompactTypeVector(2, new CompactTypeBytes(32)), [
  padBytes32(BUYER_DOMAIN),
  deployerSecret,
]);

const address = deployed.deployTxData.public.contractAddress;
const out = {
  network: NET,
  address,
  deployTx: deployed.deployTxData.public.txHash,
  deployedAt: new Date().toISOString(),
  privateStateId: PRIVATE_STATE_ID,
  buyerPk: bytesToHex(buyerPk),
};
const outPath = `src/data/midnight-contract.${NET}.json`;
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log(`✓ wrote ${outPath}`);
console.log(`  address: ${address}`);
console.log(`  buyerPk: ${out.buyerPk}`);
console.log(`  paste into VITE_DEFAULT_CONTRACT`);

try {
  await walletProvider.stop();
} catch {
  /* ignore */
}
process.exit(0);
