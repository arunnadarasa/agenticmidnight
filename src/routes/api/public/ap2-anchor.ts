import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * POST /api/public/ap2-anchor
 * Anchors a signed CartMandate on the MandateVault Compact contract.
 *
 * Undeployed (local): genesis wallet server-append → real on-chain tx.
 * Preview/Preprod/Mainnet / Cloudflare edge: simulated (no local proof server).
 */

type AnchorBody = {
  network?: string;
  mandateHash?: string;
  buyer?: string;
  seller?: string;
  amount?: number;
  supersedes?: string | null;
};

function fakeTxHash(seed: string): string {
  const t = Math.floor(Date.now() / 1000).toString(16);
  const pad = seed.padEnd(56, "0").slice(0, 56);
  return `0x${pad}${t.padStart(8, "0")}`;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  const bytes = new Uint8Array(digest);
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/public/ap2-anchor")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: AnchorBody = {};
        try {
          body = (await request.json()) as AnchorBody;
        } catch {
          return json({ error: "invalid json" }, 400);
        }

        const network = (body.network ?? "undeployed").toLowerCase();
        const mandateHash = body.mandateHash ?? "";
        if (!/^[0-9a-f]{64}$/i.test(mandateHash)) {
          return json({ error: "mandateHash must be 32-byte hex" }, 400);
        }

        if (network === "undeployed") {
          try {
            const { anchorMandateOnUndeployed } = await import(
              "@/lib/anchor-mandate.server"
            );
            const result = await anchorMandateOnUndeployed({
              mandateHash,
              seller: body.seller,
              amount: body.amount,
            });
            return json(result);
          } catch (e) {
            const message = e instanceof Error ? e.message : String(e);
            console.error("[ap2-anchor] undeployed submit failed:", message);
            return json(
              {
                error: message,
                hint: "Ensure `bun scripts/midnight-standalone.mjs status` is healthy and you ran deploy-midnight.mjs after the last stack reset.",
              },
              500,
            );
          }
        }

        // Non-local nets: Lace browser signing is out of scope for this edge route.
        await new Promise((r) => setTimeout(r, 800));
        const seed = await sha256Hex(
          `${network}:${mandateHash}:${body.buyer}:${body.seller}:${body.amount}`,
        );
        return json({
          midnightTxHash: fakeTxHash(seed),
          network,
          simulated: true,
          indexerUrl: null,
          note: "Edge simulation. Use Lace + browser publish path on preview/preprod/mainnet.",
        });
      },
    },
  },
});
