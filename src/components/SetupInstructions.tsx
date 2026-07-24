import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Terminal } from "lucide-react";
import { CopyButton } from "./CopyButton";

const KEY = "setup-dismissed-undeployed";

type Step = {
  title: string;
  body: string;
  code?: string;
};

const STEPS: Step[] = [
  {
    title: "Install Docker Desktop for Mac",
    body: "Then launch Docker and wait for the whale icon in the menu bar to go steady.",
    code: "brew install --cask docker && open -a Docker",
  },
  {
    title: "Start the local Midnight standalone stack",
    body: "Boots node + indexer + proof-server on pinned tags (node:0.22.5, indexer:4.0.2, proof:8.0.3). First run pulls ~1 GB.",
    code: "bun scripts/midnight-standalone.mjs up",
  },
  {
    title: "Point Lace at ws://localhost:9944",
    body: "Lace → Settings → Network → Custom. Lace may label it 'Preview' — the mn_addr_undeployed1… prefix confirms it's the local chain.",
  },
  {
    title: "(Optional) Fund your Lace wallet with tDUST",
    body: "Skip if only the deploy script writes. Otherwise install midnight-local-dev, copy your Lace UNSHIELDED address from the panel below, then run:",
    code: "bun run midnight:fund <unshielded-address>",
  },
  {
    title: "Deploy the Compact contract",
    body: "Writes src/data/midnight-contract.undeployed.json with the anchored address.",
    code: "VITE_NETWORK_ID=undeployed bun scripts/deploy-midnight.mjs",
  },
  {
    title: "Reload and verify preflight",
    body: "Four green pills on /undeployed-preflight = ready to anchor mandates.",
  },
];

export function SetupInstructions() {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setOpen(window.localStorage.getItem(KEY) !== "1");
  }, []);

  const dismiss = () => {
    setOpen(false);
    if (typeof window !== "undefined") window.localStorage.setItem(KEY, "1");
  };
  const reopen = () => {
    setOpen(true);
    if (typeof window !== "undefined") window.localStorage.setItem(KEY, "0");
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={reopen}
        className="chip hover:border-primary hover:text-primary"
      >
        <Terminal className="h-3 w-3" /> show setup again
      </button>
    );
  }

  return (
    <section className="panel">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-primary" />
          <h2 className="font-display text-sm font-medium tracking-tight">
            Local setup — Undeployed / standalone stack
          </h2>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          Dismiss <ChevronUp className="h-3 w-3" />
        </button>
      </header>

      <ol className="divide-y divide-border">
        {STEPS.map((s, i) => (
          <li key={i} className="px-5 py-4">
            <div className="flex items-baseline gap-3">
              <span className="mono text-xs text-primary">{String(i + 1).padStart(2, "0")}</span>
              <div className="flex-1 min-w-0">
                <h3 className="font-display text-[15px] font-medium text-foreground">
                  {s.title}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
                {s.code && (
                  <div className="mt-2 flex items-center gap-2 rounded-sm border border-border bg-background/40 px-3 py-2">
                    <code className="mono flex-1 min-w-0 break-all text-xs text-foreground">
                      {s.code}
                    </code>
                    <CopyButton value={s.code} label={`Copy step ${i + 1}`} />
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      <footer className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
        Full walkthrough with copy buttons:{" "}
        <a
          className="text-primary underline underline-offset-2"
          href="https://midnightprompts.lovable.app/undeployed"
          target="_blank"
          rel="noreferrer"
        >
          midnightprompts.lovable.app/undeployed
        </a>
        <button
          type="button"
          onClick={dismiss}
          className="ml-3 inline-flex items-center gap-1 text-xs hover:text-foreground"
        >
          Collapse <ChevronDown className="h-3 w-3" />
        </button>
      </footer>
    </section>
  );
}
