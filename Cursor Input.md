# Cursor Input

Session notes from getting **agenticmidnight** (Lovable + Midnight ZK / Undeployed) running end-to-end: local Docker stack, Compact deploy, Lace UI, and **real** on-chain `anchorMandate` txs.

Repo: https://github.com/arunnadarasa/agenticmidnight

---

## Goal

1. Bring up the local Midnight Undeployed stack (`node` / `indexer` / `proof`).
2. Compile + deploy `MandateVault.compact`.
3. Make the app usable (Connect Lace / Anchor CartMandate).
4. Replace simulated anchors with **real** ledger writes on undeployed.

---

## Successes

### 1. Indexer health (`APP__INFRA__SECRET`)

- **Symptom:** `bun scripts/midnight-standalone.mjs up` left indexer unhealthy.
- **Cause:** Indexer 4.0.2 requires `APP__INFRA__SECRET` (and a non-empty Blockfrost placeholder). Compose only set `APP__INFRA__NODE__URL`.
- **Fix:** Add `APP__INFRA__SECRET`, `APP__INFRA__SPO_NODE__BLOCKFROST_ID`, network/storage env aligned with midnight-local-dev; force-recreate containers; GraphQL readiness via **POST** (GET → 405).

### 2. Deploy script on midnight-js **4.1.1**

Working path:

- `MidnightWalletProvider` / WalletFacade (not stale `WalletBuilder` snippets).
- WebSocket polyfill (`ws` → `globalThis.WebSocket`).
- Genesis seed **`…0002`** (skill authority; `…0001` → Insufficient Funds).
- `CompiledContract.make` + `buyerSecret` witness + DUST-aware `start(true)`.
- Stable `PRIVATE_STATE_ID` + shared `PRIVATE_STATE_STORE` / password for later server-append.

Wrote `src/data/midnight-contract.undeployed.json` with address, deploy tx, `privateStateId`, `buyerPk`.

### 3. UI freeze (“Page Unresponsive”)

- **Cause:** `LaceConnect` called `onChange(setWallet)` **during render** → infinite setState loop.
- **Fix:** Bubble wallet state in `useEffect` only.

### 4. Real undeployed anchors (server-append)

Architecture (from lovable-midnight skill):

```text
Undeployed:  UI → POST /api/public/ap2-anchor → genesis wallet (server) → chain
Other nets:  Lace in browser (edge stays simulated for now)
```

Implemented:

- `src/lib/anchor-mandate.server.ts` — `findDeployedContract` + `callTx.anchorMandate`
- Shared constants in `src/lib/midnight-shared.mjs` (seed, store name, password, deterministic buyer secret)
- Deterministic buyer PK: `persistentHash([pad(32,"ap2:buyer:v1"), sk])`
- Cloudflare stub: `anchor-mandate.ssr-stub.ts` + `midnightSsrStub()` **only on `apply: "build"`**

Verified against indexer: `ContractCall` with a real tx hash and `"simulated": false`.

### 5. Vite / package hygiene

- `optimizeDeps.exclude`: `testkit-js`, `pino`, `ws`, `ssh2`, `cpu-features` (avoids hung “Loading…”).
- Do **not** ship `levelPrivateStateProvider` to the browser (browser-level / abstract-level Rollup breakage).

---

## Failures & false starts

| What went wrong | Why | Lesson |
| --- | --- | --- |
| Seed `…0001` from midnight-local-dev “master wallet” | Standalone genesis funds **`…0002`** | Prefer project skill over adjacent repos when they disagree |
| `NetworkId.Undeployed` → `Unknown VITE_NETWORK_ID=undeployed` | wallet-sdk re-exports a **namespace**: use `NetworkId.NetworkId.Undeployed` | Probe exports with a one-liner before wiring enums |
| `privateStoragePasswordProvider is required` | 4.1.1 wants a **function** + `accountId` on `levelPrivateStateProvider` | Skill’s old `{ get: async () => … }` on the providers bag is outdated |
| Skill `WalletBuilder` deploy skeleton | API surface moved to WalletFacade / testkit | Hybrid: skill for ops/seeds; docs/testkit for current APIs |
| Random `privateStateId` / random `buyerSecret` at deploy | Server-append can’t reload witness / signing key → error 117 risk | One shared `PRIVATE_STATE_ID` + deterministic secret |
| API always returned `simulated: true` | Edge-friendly stub never submitted | Undeployed needs Node + local Docker path |
| Stub alert in **local** `vite dev`: “This build cannot reach localhost Docker” | `midnightSsrStub()` ran on all SSR, including API handlers | Gate stub with `apply: "build"` (skill already said this) |
| Button clicks “do nothing” | Main thread dead from render loop, not Lace | Chrome “Page Unresponsive” is a strong signal for React infinite updates |

---

## How we would do it differently next time

1. **Read the project skill first** (`lovable-midnight.SKILL.md`) for Undeployed gotchas (seed `0002`, server-append, password policy, SSR stub gating), then cross-check midnight-js **current** package APIs.
2. **Smoke-test APIs in 30 seconds** before rewriting scripts:
   - `NetworkId` shape
   - `levelPrivateStateProvider` required fields
   - GraphQL GET vs POST
3. **Design deploy for append from day one:** stable `privateStateId`, shared LevelDB store name/password, deterministic buyer secret, persist `buyerPk` in contract JSON.
4. **Never call parent `setState` during render**; wallet → parent only via `useEffect`.
5. **SSR stubs only for production builds**; keep real Midnight Node modules in `vite dev`.
6. **Prove undeployed writes with indexer GraphQL** before polishing UI (`contractAction` → `ContractCall` + tx hash).
7. **After `midnight:down` / `up`:** always redeploy and restart the Vite server (stale address / cached `ctxPromise`).
8. **Keep debug instrumentation short-lived**; remove once logs/indexer confirm success.

---

## Current working commands

```bash
# Stack
bun scripts/midnight-standalone.mjs up
bun scripts/midnight-standalone.mjs status   # node ✓ indexer ✓ proof ✓

# Compile artefacts (once / after Compact changes)
compact compile contracts/MandateVault.compact contracts/managed/mandate-vault
rm -rf public/contract && mkdir -p public/contract && \
  cp -r contracts/managed/mandate-vault/{keys,zkir,contract} public/contract/

# Deploy (writes src/data/midnight-contract.undeployed.json)
VITE_NETWORK_ID=undeployed bun scripts/deploy-midnight.mjs

# App
bun run dev   # http://localhost:8080 — Anchor CartMandate = real undeployed tx
```

---

## Key files touched

| Path | Role |
| --- | --- |
| `docker-compose.yml` | Indexer INFRA secret / Blockfrost placeholder |
| `scripts/midnight-standalone.mjs` | Compose up + readiness checks |
| `scripts/deploy-midnight.mjs` | WalletFacade deploy + shared private state |
| `src/lib/midnight-shared.mjs` | Seed, store, password, buyer secret helpers |
| `src/lib/anchor-mandate.server.ts` | Real undeployed `anchorMandate` |
| `src/lib/anchor-mandate.ssr-stub.ts` | Cloudflare / build stub |
| `src/routes/api/public/ap2-anchor.ts` | Undeployed → real; other nets → simulated |
| `src/components/LaceConnect.tsx` | `useEffect` wallet bubble (no render-loop) |
| `vite.config.ts` | `optimizeDeps.exclude` + SSR stub **build-only** |

---

## Open / out of scope

- Preview / Preprod / Mainnet: Lace browser signing + funding still not wired as a full publish path (edge route remains simulated).
- Lace on Undeployed still needs tDUST if the user signs client-side; server-append uses genesis wallet funds instead.
- Published Cloudflare Worker cannot reach local Docker — by design; real undeployed demos run on a machine with the stack up.
