import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Music4, Shield } from "lucide-react";
import { ClientOnly } from "@/components/ClientOnly";
import { ExperimentalAgenticBanner } from "@/components/ExperimentalAgenticBanner";
import { SetupInstructions } from "@/components/SetupInstructions";
import { LaceConnect } from "@/components/LaceConnect";
import { NegotiationDemo } from "@/components/NegotiationDemo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title:
          "Rebalance Dance Choreography IP — A2A · AP2 · Midnight ZK anchor",
      },
      {
        name: "description",
        content:
          "Two agents renegotiate a dance choreography license; each new CartMandate supersedes the last on the Midnight ledger via a Compact ZK contract.",
      },
      {
        property: "og:title",
        content: "Rebalance Dance Choreography IP · Midnight ZK demo",
      },
      {
        property: "og:description",
        content:
          "Seller-agent flow that anchors AP2 CartMandates on Midnight. Compact contract + Lace wallet + local proof server.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const [wallet, setWallet] = useState<{
    address: string | null;
    unshielded: string | null;
    network: string | null;
    dust: bigint | null;
  }>({ address: null, unshielded: null, network: null, dust: null });

  return (
    <div className="min-h-screen">
      <ExperimentalAgenticBanner network={wallet.network ?? "undeployed"} />

      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-sm bg-primary text-primary-foreground">
              <Music4 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold leading-none">
                Rebalance Dance IP
              </p>
              <p className="mono text-[10px] uppercase tracking-widest text-muted-foreground">
                agentic · a2a-ap2 · midnight
              </p>
            </div>
          </div>
          <nav className="flex items-center gap-3 text-xs">
            <Link
              to="/undeployed-preflight"
              className="text-muted-foreground hover:text-foreground"
            >
              Preflight
            </Link>
            <a
              href="https://docs.midnight.network/relnotes/support-matrix"
              target="_blank"
              rel="noreferrer"
              className="text-muted-foreground hover:text-foreground"
            >
              Support matrix
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {/* Hero */}
        <section>
          <p className="chip">
            <Shield className="h-3 w-3" /> Compact ZK contract · onchain logic
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
            Two agents renegotiate a dance choreography license. Every new
            <span className="text-primary"> CartMandate</span> supersedes the
            last <span className="text-accent">on-chain</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Persona: seller agent. Vertical: dance choreography IP. This is one
            of four network variants (Preview / Preprod / Undeployed / Mainnet).
            You're on{" "}
            <code className="mono text-primary">
              {import.meta.env.VITE_NETWORK_ID ?? "undeployed"}
            </code>
            . Every write ends with a Midnight tx.
          </p>
          <div className="mt-6 grid gap-2 text-xs sm:grid-cols-3">
            <StatChip label="protocol" value="A2A · AP2" />
            <StatChip label="contract" value="MandateVault.compact" />
            <StatChip label="circuit" value="anchorMandate()" />
          </div>
        </section>

        <SetupInstructions />

        <ClientOnly
          fallback={
            <div className="panel px-5 py-10 text-center text-sm text-muted-foreground">
              Preparing wallet surface…
            </div>
          }
        >
          <LaceConnect onChange={setWallet} />
          <NegotiationDemo wallet={wallet} />
        </ClientOnly>

        <section className="panel px-5 py-4">
          <h2 className="font-display text-sm font-medium">How it flows</h2>
          <ol className="mt-3 grid gap-3 text-sm sm:grid-cols-4">
            {[
              "Buyer agent sends an IntentMandate over A2A.",
              "Seller agent replies with a CartMandate DataPart.",
              "Buyer signs; browser hashes + proves via local proof server.",
              "anchorMandate() writes to the Midnight ledger.",
            ].map((s, i) => (
              <li key={i} className="rounded-sm border border-border bg-background/40 p-3">
                <p className="mono text-[10px] uppercase tracking-widest text-primary">
                  step {i + 1}
                </p>
                <p className="mt-1 text-muted-foreground">{s}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="mt-10 border-t border-border">
        <div className="mx-auto grid max-w-6xl gap-3 px-4 py-6 text-xs text-muted-foreground sm:grid-cols-2">
          <p>
            Built during the{" "}
            <span className="text-foreground">
              Creative AI &amp; Quantum Hackathon
            </span>{" "}
            organised by StreetKode Fam during Indian Krump Festival 14.
          </p>
          <p className="sm:text-right">
            Powered by{" "}
            <a
              href="https://midnightprompts.lovable.app"
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              midnightprompts.lovable.app
            </a>{" "}
            <ArrowRight className="ml-1 inline h-3 w-3" />
          </p>
        </div>
      </footer>
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-sm border border-border bg-panel px-3 py-2">
      <span className="mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      <span className="mono text-xs text-foreground">{value}</span>
    </div>
  );
}
