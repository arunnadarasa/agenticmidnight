# agenticmidnight

Demo app for A2A and AP2 for Midnight on the undeployed network.

Built with [Lovable](https://lovable.dev) (TanStack Start, TypeScript, React, Tailwind CSS).

## Local Undeployed quickstart

```sh
bun install
bun scripts/midnight-standalone.mjs up
bun scripts/midnight-standalone.mjs status
VITE_NETWORK_ID=undeployed bun scripts/deploy-midnight.mjs
bun run dev
```

Session notes (successes, failures, what we'd do differently): see [`Cursor Input.md`](./Cursor%20Input.md).

## Lovable

Open the project in the [Lovable editor](https://lovable.dev). Changes pushed to this repo sync back into Lovable — keep `main` in a working state and avoid rewriting published history.
