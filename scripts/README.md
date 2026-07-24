# Scripts — Rebalance Dance Choreography IP

Target: **Undeployed / local standalone stack**. All scripts assume Docker
Desktop is running and the Midnight stack has been brought up.

Version source of truth is the Midnight Support Matrix:
<https://docs.midnight.network/relnotes/support-matrix>. If it disagrees with
this repo, the matrix wins — re-check before installing any pinned package.

## Script index

| Script | When to run |
| --- | --- |
| `midnight-standalone.mjs` | Bring the local node + indexer + proof-server up/down. First run pulls ~1 GB. |
| `deploy-midnight.mjs` | Compile + deploy the Compact contract; writes `src/data/midnight-contract.<network>.json`. |
| `fund-lace.sh` | (Undeployed) Fund your Lace wallet with tDUST via the `midnight-local-dev` CLI. |
| `check-midnight-wallet.mjs` | Read-only wallet doctor. Reads `MIDNIGHT_WALLET_SEED` from the shell env and prints only public addresses. |

Wire into `package.json` scripts:

```json
"scripts": {
  "midnight:compile":   "compact compile contracts/MandateVault.compact contracts/managed/mandate-vault",
  "midnight:artefacts": "rm -rf public/contract && mkdir -p public/contract && cp -r contracts/managed/mandate-vault/keys contracts/managed/mandate-vault/zkir contracts/managed/mandate-vault/contract public/contract/",
  "midnight:up":        "bun scripts/midnight-standalone.mjs up",
  "midnight:down":      "bun scripts/midnight-standalone.mjs down",
  "midnight:status":    "bun scripts/midnight-standalone.mjs status",
  "midnight:fund":      "bash scripts/fund-lace.sh",
  "midnight:deploy":    "bun scripts/deploy-midnight.mjs",
  "compile":            "bun run midnight:compile && bun run midnight:artefacts && bun run midnight:up && bun run midnight:deploy"
}
```

## Funding Lace on Undeployed

The genesis-funded seed `0x000…0002` (SECOND slot; `…0001` is empty) funds
ONLY the deployer wallet inside `scripts/deploy-midnight.mjs`. It does NOT
fund the Lace browser extension. A fresh Lace on Undeployed starts at
`0 / 250,000 tDUST` and every write pays fees in tDUST — so the first click
after connect fails unless Lace has been funded first.

Two paths — pick ONE:

- **PATH A (RECOMMENDED for this demo).** Non-interactive — the deploy
  script writes with the genesis seed; reads go through the Indexer for
  free. Skip funding entirely.
- **PATH B.** The demo needs a connected Lace wallet writing txs.

For Path B:

1. Install the local-dev faucet CLI once:

   ```bash
   git clone https://github.com/midnightntwrk/midnight-local-dev.git /tmp/midnight-local-dev
   cd /tmp/midnight-local-dev && npm install && npm run build
   # add /tmp/midnight-local-dev/bin to PATH
   ```

2. In the app, click **Connect Lace** and copy your UNSHIELDED address
   (`mn_addr_undeployed1…`).

3. In a terminal (where the local stack is running):

   ```bash
   bun run midnight:fund <unshielded-address>
   ```

4. Choose menu option **2** (`Fund accounts by public key`), paste the
   unshielded address, wait for confirmation.

5. Back in the app, the tDUST chip flips from `0` to a live number after
   ~1 block.

If `midnight-local-dev` tries to bring up its own node/indexer/proof-server
on the same ports, run `bun run midnight:down` in this project first.

## Safety

Never accept a user's recovery phrase in chat, forms, screenshots, or issues.
`scripts/check-midnight-wallet.mjs` is the sanctioned way to sanity-check
public state.
