// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import path from "node:path";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";

/** Cloudflare/production SSR only — keep real Midnight libs in `vite dev`. */
function midnightSsrStub(): Plugin {
  const wasmStub = path.resolve("src/lib/midnight-ssr-stub.ts");
  const anchorReal = path.resolve("src/lib/anchor-mandate.server.ts");
  const anchorStub = path.resolve("src/lib/anchor-mandate.ssr-stub.ts");
  return {
    name: "midnight-ssr-stub",
    enforce: "pre",
    apply: "build",
    async resolveId(id, importer, options) {
      if (!options?.ssr) return;
      if (id.startsWith("@midnight-ntwrk/")) return wasmStub;
      const resolved = await this.resolve(id, importer, {
        ...options,
        skipSelf: true,
      });
      if (resolved && resolved.id === anchorReal) return anchorStub;
      return resolved;
    },
  };
}

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [midnightSsrStub()],
    optimizeDeps: {
      // testkit-js pulls Node-only deps that hang Vite prebundling (lovable-midnight skill).
      exclude: [
        "@midnight-ntwrk/testkit-js",
        "pino",
        "ws",
        "ssh2",
        "cpu-features",
      ],
    },
  },
});
