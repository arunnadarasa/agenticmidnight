import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, TriangleAlert } from "lucide-react";

const ACK_KEY = "agentic-banner-ack";

/**
 * MANDATORY banner per spec. Non-dismissible on mainnet; collapsible elsewhere
 * with persistence in localStorage.
 */
export function ExperimentalAgenticBanner({
  network = "undeployed",
}: {
  network?: string;
}) {
  const isMainnet = network === "mainnet";
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (isMainnet) return;
    if (typeof window === "undefined") return;
    setCollapsed(window.localStorage.getItem(ACK_KEY) === "1");
  }, [isMainnet]);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    if (!isMainnet && typeof window !== "undefined") {
      window.localStorage.setItem(ACK_KEY, next ? "1" : "0");
    }
  };

  return (
    <div className="border-b border-warning/40 bg-warning/10">
      <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-2.5 text-xs">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        {collapsed ? (
          <div className="flex flex-1 items-center justify-between gap-3">
            <span className="text-warning-foreground/80">
              Experimental agentic commerce — unaudited.
            </span>
            <button
              type="button"
              onClick={toggle}
              className="inline-flex items-center gap-1 text-warning-foreground/80 hover:text-warning-foreground"
            >
              Expand <ChevronDown className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <div className="flex flex-1 items-start justify-between gap-3">
            <p className="text-warning-foreground/90 leading-relaxed">
              Experimental agentic commerce. Contracts are unaudited. mUSDC is a
              mimic token — no peg, no value. For hackathon and research use only.
              See{" "}
              <a
                href="https://midnightprompts.lovable.app/agentic-experimental"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2 hover:text-primary"
              >
                midnightprompts.lovable.app/agentic-experimental
              </a>
            </p>
            {!isMainnet && (
              <button
                type="button"
                onClick={toggle}
                className="inline-flex items-center gap-1 text-warning-foreground/80 hover:text-warning-foreground"
                aria-label="Collapse experimental banner"
              >
                Collapse <ChevronUp className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
