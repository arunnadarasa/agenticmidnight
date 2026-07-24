import { useEffect } from "react";
import { useMidnightWallet } from "@/lib/use-midnight-wallet";
import { CopyButton } from "./CopyButton";
import { Loader2, Plug, Wallet } from "lucide-react";

function short(addr: string) {
  if (addr.length <= 22) return addr;
  return `${addr.slice(0, 12)}…${addr.slice(-8)}`;
}

export function LaceConnect({
  onChange,
}: {
  onChange?: (info: {
    address: string | null;
    unshielded: string | null;
    network: string | null;
    dust: bigint | null;
  }) => void;
}) {
  const w = useMidnightWallet();

  // Bubble wallet info to parent in an effect — never call setState parents during render
  // (that caused an infinite loop → Chrome "Page Unresponsive").
  useEffect(() => {
    if (!onChange) return;
    onChange({
      address: w.address,
      unshielded: w.unshielded,
      network: w.network,
      dust: w.dust,
    });
  }, [onChange, w.address, w.unshielded, w.network, w.dust, w.status]);

  return (
    <section className="panel">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-primary" />
          <h2 className="font-display text-sm font-medium tracking-tight">Lace wallet</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="chip">
            {w.status === "connected" ? (
              <>
                <span className="dot-live" /> {w.network ?? "connected"}
              </>
            ) : w.status === "detecting" || w.status === "connecting" ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" /> {w.status}
              </>
            ) : w.status === "ready" ? (
              <>ready</>
            ) : w.status === "error" ? (
              <>not detected</>
            ) : (
              <>idle</>
            )}
          </span>
          {w.apiVersion && <span className="chip">API v{w.apiVersion}</span>}
        </div>
      </header>

      <div className="px-5 py-4">
        {w.status !== "connected" ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Connect the Lace browser extension. Reading a shielded address is a
              permission-only handshake — no signing, no funds move.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={w.connect}
                disabled={w.status !== "ready" && w.status !== "error"}
                className="inline-flex items-center justify-center gap-2 rounded-sm bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
              >
                <Plug className="h-4 w-4" /> Connect Lace
              </button>
              {w.status === "error" && (
                <button
                  type="button"
                  onClick={w.redetect}
                  className="inline-flex items-center justify-center rounded-sm border border-border bg-muted px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  Re-detect
                </button>
              )}
            </div>
          </div>
        ) : (
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-widest text-muted-foreground">
                Shielded address
              </dt>
              <dd className="mt-1 flex items-center gap-2">
                <code className="mono break-all text-xs text-foreground">
                  {short(w.address!)}
                </code>
                <CopyButton value={w.address!} label="Copy shielded address" />
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-widest text-muted-foreground">
                Unshielded address (for funding)
              </dt>
              <dd className="mt-1 flex items-center gap-2">
                {w.unshielded ? (
                  <>
                    <code className="mono break-all text-xs text-foreground">
                      {short(w.unshielded)}
                    </code>
                    <CopyButton value={w.unshielded} label="Copy unshielded address" />
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">unavailable</span>
                )}
              </dd>
            </div>

            <div className="sm:col-span-2 flex items-center justify-between border-t border-border pt-3">
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                tDUST balance
              </span>
              <span className="mono text-sm">
                {w.dust === null ? (
                  <span className="text-muted-foreground">— / 250,000 tDUST</span>
                ) : w.dust === 0n ? (
                  <span className="text-warning">0 / 250,000 tDUST — fund me</span>
                ) : (
                  <span className="text-success">
                    {w.dust.toString()} / 250,000 tDUST
                  </span>
                )}
              </span>
            </div>

            {w.dust === 0n && (
              <p className="sm:col-span-2 rounded-sm border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning-foreground/90">
                Fund your Lace wallet with tDUST first: run{" "}
                <code className="mono">bun run midnight:fund &lt;unshielded-address&gt;</code> in
                your terminal.
              </p>
            )}
          </dl>
        )}

        {w.error && (
          <p className="mt-3 rounded-sm border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground">
            {w.error}
          </p>
        )}
      </div>
    </section>
  );
}
