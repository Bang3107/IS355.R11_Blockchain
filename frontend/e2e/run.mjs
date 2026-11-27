// Chạy kiểm thử trên trình duyệt: node e2e/run.mjs   (xem e2e/README.md)
// Tự bật backend IPFS giả lập + Vite (port 5174, trỏ Hardhat local), mở Edge/Chrome không giao diện, chạy 2 kịch bản.
import { existsSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { fullDemoFlow } from "./full-demo-flow.mjs";
import { startMockIpfsBackend } from "./mock-ipfs-backend.mjs";
import { portfolioFlow } from "./portfolio-flow.mjs";

const FRONTEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEMO_DIR = path.resolve(FRONTEND_DIR, "../shared/demo");
const OUT_DIR = process.env.E2E_OUT_DIR || path.join(os.tmpdir(), "vericred-e2e-browser");
const VITE_PORT = Number(process.env.E2E_VITE_PORT || 5174);
const MOCK_PORT = Number(process.env.E2E_MOCK_PORT || 8787);

const BROWSER_CANDIDATES = [
  process.env.BROWSER_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

async function loadPuppeteer() {
  try {
    return (await import("puppeteer-core")).default;
  } catch {
    console.error("Thiếu puppeteer-core. Cài tạm (không ghi vào package.json):  npm i --no-save puppeteer-core@24");
    process.exit(2);
  }
}

async function main() {
  const executablePath = BROWSER_CANDIDATES.find((p) => existsSync(p));
  if (!executablePath) throw new Error("Không tìm thấy Edge/Chrome — đặt biến BROWSER_PATH tới file chạy của trình duyệt.");
  const rpc = await fetch("http://127.0.0.1:8545", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
  }).catch(() => null);
  if (!rpc?.ok) throw new Error("Chưa có Hardhat node ở 127.0.0.1:8545 — chạy npm run node, deploy:local, seed:local trong blockchain/.");

  mkdirSync(OUT_DIR, { recursive: true });
  const puppeteer = await loadPuppeteer();
  const mock = await startMockIpfsBackend(MOCK_PORT);

  // Biến VITE_* trong process.env được Vite ưu tiên hơn file .env
  process.env.VITE_CHAIN_ID = "31337";
  process.env.VITE_RPC_URL = "http://127.0.0.1:8545";
  process.env.VITE_BACKEND_URL = mock.url;
  process.env.VITE_IPFS_GATEWAY = `${mock.url}/ipfs/`;
  const { createServer } = await import("vite");
  const vite = await createServer({ root: FRONTEND_DIR, logLevel: "error", server: { port: VITE_PORT, strictPort: true } });
  await vite.listen();
  const baseUrl = `http://localhost:${VITE_PORT}`;

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    protocolTimeout: 120_000,
    args: ["--no-first-run", "--no-default-browser-check"],
  });
  const errors = [];
  const results = [];
  try {
    results.push(...(await portfolioFlow({ browser, baseUrl, outDir: OUT_DIR, errors })));
    results.push(...(await fullDemoFlow({ browser, baseUrl, mockUrl: mock.url, demoDir: DEMO_DIR, outDir: OUT_DIR, errors })));
  } catch (err) {
    results.push({ name: "Kịch bản chạy hết", ok: false, detail: err.stack });
    console.log(`FAIL Kịch bản chạy hết — ${err.stack}`);
  } finally {
    // Lỗi tải tài nguyên (CID giữ chỗ của dữ liệu seed không có trên IPFS giả lập) không tính là lỗi JS
    const jsErrors = errors.filter((e) => !/Failed to load resource|net::ERR/i.test(e));
    results.push({ name: "Không có lỗi JavaScript trên console", ok: jsErrors.length === 0, detail: jsErrors.join(" | ") });
    console.log(`${jsErrors.length === 0 ? "PASS" : "FAIL"} Không có lỗi JavaScript trên console${jsErrors.length ? ` — ${jsErrors.join(" | ")}` : ""}`);
    await browser.close();
    await vite.close();
    await mock.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} kiểm tra đạt · ảnh chụp: ${OUT_DIR}`);
  process.exitCode = failed.length ? 1 : 0;
}

await main();
