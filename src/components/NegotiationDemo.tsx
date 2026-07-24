import { useMemo, useState } from "react";
import {
  ArrowRight,
  Anchor,
  Check,
  ExternalLink,
  Loader2,
  RefreshCw,
  Shuffle,
} from "lucide-react";
import { hashMandate, shortHash, type CartMandate } from "@/lib/mandate-hash";
import { fmtUSDC, short } from "@/lib/appearance";
import { CopyButton } from "./CopyButton";

type Anchored = {
  txHash: string;
  network: string;
  simulated: boolean;
  indexerUrl: string | null;
  mandateHash: string;
  supersedes: string | null;
  amount: number;
  provingMs: number;
};

const CHOREO = {
  id: "choreo_krump_144",
  title: "STREETKODE · Rebalance Sequence №14",
  seller: "seller.streetkode.dance",
  buyer: "buyer.studio-14.agent",
};

const SCOPES: CartMandate["licenseScope"][] = [
  "performance",
  "sync",
  "commercial",
];

type Props = {
  wallet: {
    address: string | null;
    unshielded: string | null;
    network: string | null;
    dust: bigint | null;
  };
};

export function NegotiationDemo({ wallet }: Props) {
  const [amount, setAmount] = useState(1250);
  const [scope, setScope] = useState<CartMandate["licenseScope"]>("performance");
  const [priorHash, setPriorHash] = useState<string | null>(null);
  const [proving, setProving] = useState(false);
  const [progressMs, setProgressMs] = useState(0);
  const [history, setHistory] = useState<Anchored[]>([]);

  const draftMandate: CartMandate = useMemo(
    () => ({
      version: "ap2.cart-mandate/v1",
      choreoId: CHOREO.id,
      choreoTitle: CHOREO.title,
      seller: CHOREO.seller,
      buyer: CHOREO.buyer,
      amountUSDC: amount,
      licenseScope: scope,
      supersedes: priorHash,
      createdAt: new Date().toISOString().slice(0, 10),
    }),
    [amount, scope, priorHash],
  );

  const netId = wallet.network ?? "undeployed";
  const isUndeployed = netId === "undeployed";
  const needsDust = !isUndeployed && wallet.dust === 0n;
  const canAnchor = !proving && !needsDust;

  async function onAnchor() {
    setProving(true);
    setProgressMs(0);
    const started = performance.now();
    const iv = window.setInterval(
      () => setProgressMs(Math.round(performance.now() - started)),
      120,
    );

    try {
      const mandateHash = await hashMandate(draftMandate);
      const resp = await fetch("/api/public/ap2-anchor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          network: netId,
          mandateHash,
          buyer: draftMandate.buyer,
          seller: draftMandate.seller,
          amount: draftMandate.amountUSDC,
          supersedes: draftMandate.supersedes ?? null,
        }),
      });
      const data = (await resp.json()) as {
        midnightTxHash?: string;
        network?: string;
        indexerUrl?: string | null;
        simulated?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.midnightTxHash) {
        throw new Error(data.error ?? `anchor failed (${resp.status})`);
      }
      const provingMs = Math.round(performance.now() - started);
      const entry: Anchored = {
        txHash: data.midnightTxHash,
        network: data.network ?? netId,
        simulated: Boolean(data.simulated),
        indexerUrl: data.indexerUrl ?? null,
        mandateHash,
        supersedes: draftMandate.supersedes ?? null,
        amount: draftMandate.amountUSDC,
        provingMs,
      };
      setHistory((h) => [entry, ...h].slice(0, 6));
      setPriorHash(mandateHash);
    } catch (e) {
      console.error(e);
      window.alert(e instanceof Error ? e.message : String(e));
    } finally {
      window.clearInterval(iv);
      setProving(false);
      setProgressMs(0);
    }
  }

  return (
    <section className="panel">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <div className="flex items-center gap-2">
          <Shuffle className="h-4 w-4 text-accent" />
          <h2 className="font-display text-sm font-medium tracking-tight">
            Rebalance negotiation · A2A · AP2
          </h2>
        </div>
        <span className="chip">
          persona: seller agent
        </span>
      </header>

      {/* Transcript */}
      <div className="grid gap-0 md:grid-cols-2 md:divide-x md:divide-border">
        <div className="border-b border-border p-5 md:border-b-0">
          <p className="text-[10px] uppercase tracking-widest text-accent">
            01 · Buyer agent
          </p>
          <p className="mt-2 font-display text-lg leading-snug">
            IntentMandate: license{" "}
            <span className="text-primary">{CHOREO.title}</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            application/vnd.ap2.intent-mandate+json ·{" "}
            <code className="mono">from={CHOREO.buyer}</code>
          </p>
        </div>

        <div className="p-5">
          <p className="text-[10px] uppercase tracking-widest text-primary">
            02 · Seller agent (you)
          </p>
          <p className="mt-2 font-display text-lg leading-snug">
            CartMandate: <span className="text-primary">{fmtUSDC(amount)}</span>{" "}
            <span className="text-muted-foreground">/ {scope} license</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            application/vnd.ap2.cart-mandate+json{" "}
            {priorHash && (
              <>
                · <span className="text-accent">supersedes</span>{" "}
                <code className="mono">{shortHash(priorHash, 6)}</code>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="grid gap-4 border-t border-border p-5 md:grid-cols-3">
        <div>
          <label className="block text-[10px] uppercase tracking-widest text-muted-foreground">
            Rebalanced fee (USDC)
          </label>
          <input
            type="number"
            min={0}
            step={50}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value || 0))}
            className="mono mt-1 w-full rounded-sm border border-input bg-background/40 px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] uppercase tracking-widest text-muted-foreground">
            License scope
          </label>
          <div className="mt-1 flex gap-1">
            {SCOPES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScope(s)}
                className={`flex-1 rounded-sm border px-2 py-2 text-xs uppercase tracking-wider transition ${
                  scope === s
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input bg-background/40 text-muted-foreground hover:text-foreground"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-end">
          <button
            type="button"
            onClick={onAnchor}
            disabled={!canAnchor}
            className="relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-sm bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {proving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Proving… {(progressMs / 1000).toFixed(1)}s
              </>
            ) : (
              <>
                <Anchor className="h-4 w-4" />
                Anchor CartMandate on Midnight
              </>
            )}
          </button>
          {needsDust && (
            <p className="mt-2 text-[11px] text-warning">
              Fund tDUST first to submit on {netId}.
            </p>
          )}
          {isUndeployed && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              Undeployed: real on-chain submit via genesis seed (…0002). First
              proof can take 30–120s.
            </p>
          )}
        </div>
      </div>

      {/* Proving indicator */}
      {proving && (
        <div className="proving-scan border-t border-border bg-primary/5 px-5 py-3 text-xs text-primary">
          <div className="proving-scan-bar" />
          <div className="relative flex items-center gap-2">
            <Loader2 className="h-3 w-3 animate-spin" />
            Proving… this can take 30–120s on the local proof server. UI stays
            usable while ZK circuits crunch.
          </div>
        </div>
      )}

      {/* History */}
      <div className="border-t border-border">
        <div className="flex items-center justify-between px-5 py-3">
          <h3 className="font-display text-sm font-medium">Anchored mandates</h3>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setHistory([]);
                setPriorHash(null);
              }}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className="h-3 w-3" /> reset
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted-foreground">
            No anchors yet. Submit a CartMandate to write it to the Midnight
            ledger.
          </p>
        ) : (
          <ol className="divide-y divide-border">
            {history.map((h, i) => (
              <li key={h.txHash} className="grid gap-2 px-5 py-3 md:grid-cols-[auto_1fr_auto] md:items-center">
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-success" />
                  <span className="mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    #{history.length - i}
                  </span>
                  {h.simulated && (
                    <span className="chip !border-warning/40 !bg-warning/10 !text-warning">
                      simulated
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="mono break-all text-xs">
                      tx {short(h.txHash, 8, 6)}
                    </code>
                    <CopyButton value={h.txHash} />
                    {h.indexerUrl && (
                      <a
                        href={h.indexerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                      >
                        indexer <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span>hash {shortHash(h.mandateHash, 6)}</span>
                    {h.supersedes && (
                      <span className="flex items-center gap-1">
                        <ArrowRight className="h-3 w-3" /> supersedes{" "}
                        <code className="mono">{shortHash(h.supersedes, 6)}</code>
                      </span>
                    )}
                    <span>· proved in {(h.provingMs / 1000).toFixed(1)}s</span>
                    <span>· {h.network}</span>
                  </div>
                </div>
                <div className="mono text-sm text-primary">{fmtUSDC(h.amount)}</div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
