import { useCallback, useEffect, useState } from "react";

/**
 * DApp Connector API v4 wallet hook. Self-contained — no @midnight-ntwrk/*
 * package is required for detection; Lace injects everything at window.midnight.
 * See spec: "Connect-Lace boilerplate".
 */
export type WalletStatus =
  | "idle"
  | "detecting"
  | "ready"
  | "connecting"
  | "connected"
  | "error";

type Connector = {
  apiVersion: string;
  name?: string;
  connect: (networkId: string) => Promise<ConnectedApi>;
  isEnabled?: () => Promise<boolean>;
};

type ConnectedApi = {
  getShieldedAddresses?: () => Promise<string[] | Record<string, string>>;
  getUnshieldedAddress?: () => Promise<
    string | { unshieldedAddress: string }
  >;
  getDustAddress?: () => Promise<string>;
  getDustBalance?: () => Promise<{ balance: bigint }>;
  getConfiguration?: () => Promise<{
    indexerUri?: string;
    indexerWsUri?: string;
    proverServerUri?: string;
  }>;
};

function pickConnector(): Connector | null {
  if (typeof window === "undefined") return null;
  const m = (window as unknown as { midnight?: Record<string, Connector> }).midnight;
  if (!m) return null;
  for (const v of Object.values(m)) {
    if (
      v &&
      typeof v === "object" &&
      "apiVersion" in v &&
      /^4\./.test(String(v.apiVersion))
    ) {
      return v as Connector;
    }
  }
  const first = Object.values(m)[0];
  return first && "apiVersion" in first ? (first as Connector) : null;
}

export function useMidnightWallet() {
  const [status, setStatus] = useState<WalletStatus>("idle");
  const [address, setAddress] = useState<string | null>(null);
  const [unshielded, setUnshielded] = useState<string | null>(null);
  const [apiVersion, setApiVersion] = useState<string | null>(null);
  const [network, setNetwork] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dust, setDust] = useState<bigint | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setStatus((p) => (p === "connected" ? p : "detecting"));
    setError(null);
    const t0 = Date.now();
    const iv = window.setInterval(() => {
      const c = pickConnector();
      if (c) {
        window.clearInterval(iv);
        setApiVersion(c.apiVersion);
        setStatus((p) => (p === "connected" ? p : "ready"));
      } else if (Date.now() - t0 > 5000) {
        window.clearInterval(iv);
        setStatus("error");
        setError("No Midnight wallet detected. Install Lace from lace.io.");
      }
    }, 100);
    return () => window.clearInterval(iv);
  }, [tick]);

  const connect = useCallback(async () => {
    try {
      setError(null);
      setStatus("connecting");
      const c = pickConnector();
      if (!c) throw new Error("No Midnight wallet detected.");
      const preferred =
        (import.meta.env.VITE_NETWORK_ID as string | undefined) || "undeployed";
      const candidates = Array.from(
        new Set([preferred, "preview", "preprod", "undeployed", "mainnet"]),
      );
      let api: ConnectedApi | null = null;
      let used: string | null = null;
      for (const n of candidates) {
        try {
          api = await c.connect(n);
          used = n;
          break;
        } catch {
          /* try next */
        }
      }
      if (!api || !used) throw new Error("Failed to connect to Lace.");

      let addr: string | null = null;
      if (typeof api.getShieldedAddresses === "function") {
        try {
          const s = await api.getShieldedAddresses();
          if (Array.isArray(s)) addr = s[0] ?? null;
          else if (s && typeof s === "object") addr = Object.values(s)[0] ?? null;
        } catch {
          /* ignore */
        }
      }
      let uAddr: string | null = null;
      if (typeof api.getUnshieldedAddress === "function") {
        try {
          const raw = await api.getUnshieldedAddress();
          // Lace may return a raw string OR { unshieldedAddress }.
          uAddr =
            typeof raw === "string"
              ? raw
              : raw &&
                  typeof raw === "object" &&
                  "unshieldedAddress" in (raw as object)
                ? String(
                    (raw as { unshieldedAddress: string }).unshieldedAddress,
                  )
                : null;
        } catch {
          /* ignore */
        }
      }
      if (!addr && uAddr) addr = uAddr;
      if (!addr) throw new Error("Connected but couldn't read an address.");

      let bal: bigint | null = null;
      if (typeof api.getDustBalance === "function") {
        try {
          const r = await api.getDustBalance();
          bal = r?.balance ?? null;
        } catch {
          /* ignore */
        }
      }

      setAddress(addr);
      setUnshielded(uAddr);
      setDust(bal);
      setNetwork(used);
      setStatus("connected");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }, []);

  return {
    status,
    address,
    unshielded,
    apiVersion,
    network,
    error,
    dust,
    connect,
    disconnect: () => {
      setAddress(null);
      setUnshielded(null);
      setDust(null);
      setNetwork(null);
      setStatus("ready");
      setError(null);
    },
    redetect: () => setTick((n) => n + 1),
  };
}
