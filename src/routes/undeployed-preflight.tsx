import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, Loader2, X, ArrowLeft } from "lucide-react";
import { ClientOnly } from "@/components/ClientOnly";

type Check = {
  key: string;
  label: string;
  url: string | (() => string);
  test: (r: Response) => Promise<boolean>;
};

const CHECKS: Check[] = [
  {
    key: "node",
    label: "Midnight node · ws://localhost:9944",
    // WebSocket probe is done separately below.
    url: () => "ws://localhost:9944",
    test: async () => true,
  },
  {
    key: "indexer",
    label: "Indexer GraphQL · /api/v4/graphql",
    url: "http://localhost:8088/api/v4/graphql",
    test: async (r) => r.ok || r.status === 400,
  },
  {
    key: "proof",
    label: "Proof server · :6300",
    url: "http://localhost:6300/health",
    test: async (r) => r.ok,
  },
  {
    key: "lace",
    label: "Lace wallet injected (window.midnight)",
    url: () => "window",
    test: async () => true,
  },
];

type Status = "pending" | "ok" | "fail";

export const Route = createFileRoute("/undeployed-preflight")({
  head: () => ({
    meta: [
      { title: "Undeployed preflight — Rebalance Dance IP" },
      {
        name: "description",
        content:
          "Live health checks for the local Midnight standalone stack: node, indexer, proof server, and Lace wallet injection.",
      },
      { property: "og:title", content: "Undeployed preflight — Rebalance Dance IP" },
      {
        property: "og:description",
        content:
          "Four green pills = ready to anchor CartMandates on the local Midnight chain.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PreflightPage,
});

function PreflightPage() {
  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" /> back to demo
        </Link>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight">
          Undeployed preflight
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Live probes against your local Midnight standalone stack. Four green
          pills = ready to anchor mandates on the local chain.
        </p>

        <ClientOnly
          fallback={
            <div className="panel mt-6 px-5 py-10 text-center text-sm text-muted-foreground">
              Loading probes…
            </div>
          }
        >
          <PreflightChecks />
        </ClientOnly>
      </div>
    </div>
  );
}

function PreflightChecks() {
  const [state, setState] = useState<Record<string, Status>>({});
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({});

    // HTTP probes
    (async () => {
      for (const c of CHECKS) {
        if (c.key === "node" || c.key === "lace") continue;
        try {
          const url = typeof c.url === "function" ? c.url() : c.url;
          const res = await fetch(url, {
            method: c.key === "indexer" ? "POST" : "GET",
            headers:
              c.key === "indexer" ? { "Content-Type": "application/json" } : undefined,
            body: c.key === "indexer" ? JSON.stringify({ query: "{__typename}" }) : undefined,
          });
          const ok = await c.test(res);
          if (alive) setState((s) => ({ ...s, [c.key]: ok ? "ok" : "fail" }));
        } catch {
          if (alive) setState((s) => ({ ...s, [c.key]: "fail" }));
        }
      }
    })();

    // Node WS probe
    try {
      const ws = new WebSocket("ws://localhost:9944");
      const t = window.setTimeout(() => {
        try {
          ws.close();
        } catch {}
        if (alive) setState((s) => ({ ...s, node: "fail" }));
      }, 3000);
      ws.onopen = () => {
        window.clearTimeout(t);
        try {
          ws.close();
        } catch {}
        if (alive) setState((s) => ({ ...s, node: "ok" }));
      };
      ws.onerror = () => {
        window.clearTimeout(t);
        if (alive) setState((s) => ({ ...s, node: "fail" }));
      };
    } catch {
      setState((s) => ({ ...s, node: "fail" }));
    }

    // Lace probe
    const t0 = Date.now();
    const iv = window.setInterval(() => {
      const m = (window as unknown as { midnight?: Record<string, unknown> }).midnight;
      if (m && Object.keys(m).length > 0) {
        window.clearInterval(iv);
        if (alive) setState((s) => ({ ...s, lace: "ok" }));
      } else if (Date.now() - t0 > 5000) {
        window.clearInterval(iv);
        if (alive) setState((s) => ({ ...s, lace: "fail" }));
      }
    }, 100);

    return () => {
      alive = false;
      window.clearInterval(iv);
    };
  }, [nonce]);

  return (
    <>
      <ul className="panel mt-6 divide-y divide-border">
        {CHECKS.map((c) => {
          const st = state[c.key] ?? "pending";
          return (
            <li key={c.key} className="flex items-center justify-between px-5 py-4">
              <div className="min-w-0">
                <p className="font-display text-sm">{c.label}</p>
                <p className="mono mt-0.5 text-[11px] text-muted-foreground">
                  {typeof c.url === "function" ? c.url() : c.url}
                </p>
              </div>
              <span
                className={`chip ${
                  st === "ok"
                    ? "!border-success/40 !bg-success/10 !text-success"
                    : st === "fail"
                    ? "!border-destructive/40 !bg-destructive/10 !text-destructive"
                    : ""
                }`}
              >
                {st === "ok" ? (
                  <>
                    <Check className="h-3 w-3" /> ready
                  </>
                ) : st === "fail" ? (
                  <>
                    <X className="h-3 w-3" /> unreachable
                  </>
                ) : (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" /> probing
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => setNonce((n) => n + 1)}
        className="mt-4 inline-flex items-center gap-2 rounded-sm border border-border bg-muted px-3 py-2 text-xs text-muted-foreground hover:text-foreground"
      >
        Re-run probes
      </button>
    </>
  );
}
