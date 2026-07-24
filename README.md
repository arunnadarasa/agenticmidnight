# agenticmidnight

Demo app for **A2A · AP2** dance-choreography license renegotiation on **Midnight**, targeting the local **Undeployed** network.

Two agents exchange IntentMandate / CartMandate messages; each new CartMandate is hashed in the browser and **anchored on-chain** via the Compact circuit `anchorMandate()` in `MandateVault.compact`.

Built with [Lovable](https://lovable.dev) — TanStack Start, TypeScript, React, Tailwind CSS — plus Midnight JS **4.1.1**, Compact, and a local Docker stack (node / indexer / proof server).

---

## What works on Undeployed

| Path | Behavior |
| --- | --- |
| `POST /api/public/ap2-anchor` | **Real** ledger submit via genesis seed `…0002` (server-append). History rows should **not** show a SIMULATED chip. |
| Preview / Preprod / Mainnet (this route) | Still returns a simulated hash (Lace browser publish is out of scope for the edge handler). |
| Lace “Connect” | Permission handshake for address / dust display. Undeployed writes do **not** need Lace to sign. |

Architecture:

```text
Undeployed:  UI → POST /api/public/ap2-anchor → genesis wallet (Node) → local chain
Other nets:  Lace in browser (not fully wired in this demo route)
```

Session notes (successes, failures, what we’d do differently): [`Cursor Input.md`](./Cursor%20Input.md).

---

## Prerequisites

- [Bun](https://bun.sh)
- Docker Desktop (or compatible engine)
- [Compact compiler](https://docs.midnight.network) on your `PATH` (for recompiling contracts)
- Optional: [Lace](https://www.lace.io) browser extension (API v4) for the Connect Lace UI

---

## Local Undeployed quickstart

```sh
bun install

# 1) Local Midnight stack
bun scripts/midnight-standalone.mjs up
bun scripts/midnight-standalone.mjs status
# expect: node ✓  indexer ✓  proof ✓

# 2) Compile Compact artefacts (after contract changes)
compact compile contracts/MandateVault.compact contracts/managed/mandate-vault
rm -rf public/contract && mkdir -p public/contract && \
  cp -r contracts/managed/mandate-vault/{keys,zkir,contract} public/contract/

# 3) Deploy MandateVault (writes src/data/midnight-contract.undeployed.json)
VITE_NETWORK_ID=undeployed bun scripts/deploy-midnight.mjs

# 4) App
bun run dev
# → http://localhost:8080
```

Click **Anchor CartMandate on Midnight**. First proof can take **30–120s**. A successful row shows a real tx hash and **no** yellow SIMULATED badge.

After any `midnight-standalone.mjs down` / `up`, **redeploy** and restart `bun run dev` (chain state is wiped; the JSON address goes stale).

---

## Important Undeployed gotchas

- Genesis-funded seed is **`…0002`**, not `…0001` (wrong seed → Insufficient Funds).
- Indexer needs `APP__INFRA__SECRET` (and Blockfrost placeholder) in `docker-compose.yml`.
- Deploy + server-append must share `PRIVATE_STATE_STORE` / `PRIVATE_STATE_ID` / password from `src/lib/midnight-shared.mjs` (mismatch → Custom error **117**).
- `wallet-sdk` NetworkId is nested: `NetworkId.NetworkId.Undeployed`.
- Vite `optimizeDeps.exclude` includes `testkit-js`, `pino`, `ws` so the dev server does not hang.
- Midnight SSR stubs apply on **`vite build` only** — local `vite dev` must load the real `anchor-mandate.server.ts`.

---

## Key files

| Path | Role |
| --- | --- |
| `contracts/MandateVault.compact` | On-chain CartMandate anchor |
| `scripts/midnight-standalone.mjs` | Docker stack up / status / down |
| `scripts/deploy-midnight.mjs` | Deploy with WalletFacade + genesis seed |
| `src/lib/anchor-mandate.server.ts` | Real undeployed `anchorMandate` submit |
| `src/routes/api/public/ap2-anchor.ts` | API: undeployed → real; else → simulated |
| `src/data/midnight-contract.undeployed.json` | Deployed contract address (refresh after redeploy) |
| `Cursor Input.md` | Full session learnings |

---

## Lovable

Open the project in the [Lovable editor](https://lovable.dev). Commits on the connected branch sync back into Lovable — keep `main` working and **do not** force-push / rewrite published history.
