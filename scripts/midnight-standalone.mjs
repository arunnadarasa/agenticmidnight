#!/usr/bin/env bun
// Thin wrapper around `docker compose` for the local Midnight standalone stack.
// Usage: bun scripts/midnight-standalone.mjs {up|down|status}

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import net from "node:net";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, ".midnight");
const OUT_FILE = path.join(OUT_DIR, "standalone.docker-compose.yml");
const SRC_FILE = path.join(ROOT, "docker-compose.yml");

const cmd = process.argv[2] ?? "status";

function sh(bin, args, opts = {}) {
  const r = spawnSync(bin, args, { stdio: "inherit", ...opts });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function writeCompose() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.copyFileSync(SRC_FILE, OUT_FILE);
  const outYml = fs.readFileSync(OUT_FILE, "utf8");
  const hasSecret = /APP__INFRA__SECRET\s*:/.test(outYml);
  const hasBlockfrost = /APP__INFRA__SPO_NODE__BLOCKFROST_ID\s*:/.test(outYml);
  if (!hasSecret || !hasBlockfrost) {
    console.error(
      "Generated compose is missing required indexer env (APP__INFRA__SECRET and/or APP__INFRA__SPO_NODE__BLOCKFROST_ID).",
    );
    console.error(`  src: ${SRC_FILE}`);
    console.error(`  out: ${OUT_FILE}`);
    process.exit(1);
  }
}

function checkTcp(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const s = new net.Socket();
    const to = setTimeout(() => {
      s.destroy();
      resolve(false);
    }, timeoutMs);
    s.once("error", () => {
      clearTimeout(to);
      resolve(false);
    });
    s.connect(port, host, () => {
      clearTimeout(to);
      s.end();
      resolve(true);
    });
  });
}

function checkHttp(url, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      resolve((res.statusCode ?? 500) < 500);
      res.resume();
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

function checkIndexerGraphql(timeoutMs = 1500) {
  // GraphQL endpoint rejects GET (405); probe with a minimal POST.
  return new Promise((resolve) => {
    const body = JSON.stringify({ query: "{ __typename }" });
    const req = http.request(
      {
        hostname: "localhost",
        port: 8088,
        path: "/api/v4/graphql",
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": Buffer.byteLength(body),
        },
        timeout: timeoutMs,
      },
      (res) => {
        let data = "";
        res.on("data", (c) => {
          data += c;
        });
        res.on("end", () => {
          resolve(
            (res.statusCode ?? 500) === 200 && data.includes("__typename"),
          );
        });
      },
    );
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
    req.write(body);
    req.end();
  });
}

async function waitReady() {
  console.log("Polling readiness (node:9944, indexer:8088, proof:6300)…");
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    const [node, indexer, proof] = await Promise.all([
      checkTcp("localhost", 9944),
      checkIndexerGraphql(),
      checkHttp("http://localhost:6300/health"),
    ]);
    process.stdout.write(
      `\r  node:${node ? "✓" : "…"}  indexer:${indexer ? "✓" : "…"}  proof:${proof ? "✓" : "…"}   `,
    );
    if (node && indexer && proof) {
      console.log("\nAll services ready.");
      return;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  console.error("\nTimed out waiting for services. Check `docker ps` and container logs.");
  process.exit(1);
}

async function status() {
  const [node, indexer, proof] = await Promise.all([
    checkTcp("localhost", 9944),
    checkIndexerGraphql(),
    checkHttp("http://localhost:6300/health"),
  ]);
  console.log(`node    ws://localhost:9944                 ${node ? "✓" : "✗"}`);
  console.log(`indexer http://localhost:8088/api/v4/graphql ${indexer ? "✓" : "✗"}`);
  console.log(`proof   http://localhost:6300               ${proof ? "✓" : "✗"}`);
}

switch (cmd) {
  case "up": {
    writeCompose();
    sh("docker", ["compose", "-f", OUT_FILE, "pull"]);
    // Force recreate so env changes (e.g. APP__INFRA__SECRET) always apply.
    sh("docker", ["compose", "-f", OUT_FILE, "up", "-d", "--force-recreate"]);
    await waitReady();
    break;
  }
  case "down": {
    if (!fs.existsSync(OUT_FILE)) writeCompose();
    sh("docker", ["compose", "-f", OUT_FILE, "down", "-v"]);
    break;
  }
  case "status": {
    await status();
    break;
  }
  default:
    console.error(`unknown command: ${cmd}`);
    console.error("usage: bun scripts/midnight-standalone.mjs {up|down|status}");
    process.exit(1);
}
