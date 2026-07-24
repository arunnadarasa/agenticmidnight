import { useEffect, useState, type ReactNode } from "react";

/**
 * Gate children until after client hydration. Required for any Midnight
 * / window.midnight code path — SSR has no wallet extension.
 */
export function ClientOnly({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  if (!hydrated) return <>{fallback}</>;
  return <>{children}</>;
}
