/**
 * Undeployed-only: submit a real anchorMandate tx via the genesis wallet.
 * Lovable/Cloudflare builds never reach the local Docker stack — see
 * anchor-mandate.ssr-stub.ts + midnightSsrStub() in vite.config.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket } from "ws";
import {
  BUYER_DOMAIN,
  GENESIS_SEED,
  PRIVATE_STATE_ID,
  PRIVATE_STATE_STORE,
  PRIVATE_STORAGE_PASSWORD,
  bytesToHex,
  getBuyerSecret,
  hexToBytes32,
  padBytes32,
} from "./midnight-shared.mjs";

globalThis.WebSocket ??= WebSocket;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

type AnchorInput = {
  mandateHash: string;
  seller?: string;
  amount?: number;
};

type AnchorResult = {
  midnightTxHash: string;
  network: "undeployed";
  simulated: false;
  indexerUrl: string;
  contractAddress: string;
  buyerPk: string;
};

type Ctx = {
  address: string;
  providers: Record<string, unknown>;
  found: {
    callTx: {
      anchorMandate: (
        mandateHash: Uint8Array,
        buyer: Uint8Array,
        seller: Uint8Array,
        amount: bigint,
      ) => Promise<{ public: { txHash: string } }>;
    };
    deployTxData: {
      private: {
        signingKey?: unknown;
        initialPrivateState?: { buyerSecret?: Uint8Array };
      };
    };
  };
  buyerPk: Uint8Array;
  buyerSecret: Uint8Array;
};

let cachedAddress: string | null = null;
let ctxPromise: Promise<Ctx> | null = null;

function readContractAddress(): string {
  const p = path.join(ROOT, "src/data/midnight-contract.undeployed.json");
  if (!fs.existsSync(p)) {
    throw new Error(
      `Missing ${p}. Run: VITE_NETWORK_ID=undeployed bun scripts/deploy-midnight.mjs`,
    );
  }
  const j = JSON.parse(fs.readFileSync(p, "utf8")) as {
    address?: string;
  };
  if (!j.address) throw new Error("midnight-contract.undeployed.json has no address");
  return j.address;
}

async function deriveBuyerPk(buyerSecret: Uint8Array): Promise<Uint8Array> {
  const { persistentHash, CompactTypeVector, CompactTypeBytes } = await import(
    "@midnight-ntwrk/compact-runtime"
  );
  const vecType = new CompactTypeVector(2, new CompactTypeBytes(32));
  return persistentHash(vecType, [padBytes32(BUYER_DOMAIN), buyerSecret]);
}

async function buildCtx(address: string): Promise<Ctx> {
  const { setNetworkId } = await import("@midnight-ntwrk/midnight-js-network-id");
  const { NetworkId } = await import("@midnight-ntwrk/wallet-sdk");
  const { findDeployedContract } = await import(
    "@midnight-ntwrk/midnight-js-contracts"
  );
  const { httpClientProofProvider } = await import(
    "@midnight-ntwrk/midnight-js-http-client-proof-provider"
  );
  const { indexerPublicDataProvider } = await import(
    "@midnight-ntwrk/midnight-js-indexer-public-data-provider"
  );
  const { NodeZkConfigProvider } = await import(
    "@midnight-ntwrk/midnight-js-node-zk-config-provider"
  );
  const { levelPrivateStateProvider } = await import(
    "@midnight-ntwrk/midnight-js-level-private-state-provider"
  );
  const { CompiledContract } = await import(
    "@midnight-ntwrk/midnight-js-protocol/compact-js"
  );
  const { MidnightWalletProvider } = await import("@midnight-ntwrk/testkit-js");
  const { default: pino } = await import("pino");

  const WalletNetworkId = (NetworkId as { NetworkId?: typeof NetworkId })
    ?.NetworkId ?? NetworkId;
  setNetworkId("undeployed");

  const INDEXER_URL =
    process.env.VITE_INDEXER_URL ?? "http://localhost:8088/api/v4/graphql";
  const INDEXER_WS_URL =
    process.env.VITE_INDEXER_WS_URL ?? "ws://localhost:8088/api/v4/graphql/ws";
  const PROOF_SERVER_URL =
    process.env.VITE_PROOF_SERVER_URL ?? "http://localhost:6300";
  const NODE_HTTP = process.env.VITE_NODE_URL ?? "http://localhost:9944";
  const NODE_WS = process.env.VITE_NODE_WS ?? "ws://localhost:9944";
  const ZK_CONFIG_PATH = path.join(ROOT, "contracts/managed/mandate-vault");

  const contractEntry = path.join(ROOT, "public/contract/contract/index.js");
  const mod = await import(contractEntry);
  const Contract = mod.Contract ?? mod.default?.Contract;
  if (!Contract) throw new Error("Contract export missing from public/contract");

  const logger = pino({ level: process.env.DEBUG_LEVEL ?? "warn" });
  const envConfig = {
    walletNetworkId: WalletNetworkId.Undeployed,
    networkId: "undeployed",
    indexer: INDEXER_URL,
    indexerWS: INDEXER_WS_URL,
    node: NODE_HTTP,
    nodeWS: NODE_WS,
    proofServer: PROOF_SERVER_URL,
    faucet: undefined,
  };

  const walletProvider = await MidnightWalletProvider.build(
    logger,
    envConfig,
    GENESIS_SEED,
  );
  await walletProvider.start(true);

  const accountId = walletProvider.unshieldedKeystore
    .getBech32Address()
    .asString();

  const buyerSecret = getBuyerSecret();
  const buyerPk = await deriveBuyerPk(buyerSecret);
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
    buyerSecret: ({
      privateState,
    }: {
      privateState: { buyerSecret: Uint8Array };
    }) => [privateState, privateState.buyerSecret],
  });
  compiledContract = CompiledContract.withCompiledFileAssets(
    compiledContract,
    ZK_CONFIG_PATH,
  );

  const found = await findDeployedContract(providers, {
    compiledContract,
    contractAddress: address,
    privateStateId: PRIVATE_STATE_ID,
    initialPrivateState: { buyerSecret },
  });

  return {
    address,
    providers,
    found: found as Ctx["found"],
    buyerPk,
    buyerSecret,
  };
}

async function getCtx(): Promise<Ctx> {
  const address = readContractAddress();
  if (address !== cachedAddress) {
    cachedAddress = address;
    ctxPromise = buildCtx(address);
  }
  return ctxPromise!;
}

export async function anchorMandateOnUndeployed(
  input: AnchorInput,
): Promise<AnchorResult> {
  const mandateHash = hexToBytes32(input.mandateHash);
  const seller = padBytes32(input.seller ?? "seller.streetkode.dance");
  const amount = BigInt(Math.max(0, Math.floor(Number(input.amount ?? 0))));

  const ctx = await getCtx();
  const result = await ctx.found.callTx.anchorMandate(
    mandateHash,
    ctx.buyerPk,
    seller,
    amount,
  );
  const txHash = result.public.txHash;
  const indexer =
    process.env.VITE_INDEXER_URL ?? "http://localhost:8088/api/v4/graphql";

  return {
    midnightTxHash: String(txHash),
    network: "undeployed",
    simulated: false,
    indexerUrl: indexer,
    contractAddress: ctx.address,
    buyerPk: bytesToHex(ctx.buyerPk),
  };
}
