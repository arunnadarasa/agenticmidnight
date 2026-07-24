/** Cloudflare / production stub — local Docker stack is unreachable at the edge. */
export async function anchorMandateOnUndeployed(_input: {
  mandateHash: string;
  seller?: string;
  amount?: number;
}): Promise<never> {
  throw new Error(
    "Real undeployed anchors require the local Midnight stack (bun run midnight:up + deploy). This build cannot reach localhost Docker.",
  );
}
