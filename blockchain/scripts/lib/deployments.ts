import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { artifacts } from "hardhat";

/** Thư mục gốc của repo (…/IS355.R11_Blockchain). */
export const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
export const DEPLOYMENTS_DIR = path.join(REPO_ROOT, "blockchain", "deployments");

export const CONTRACT_NAMES = ["CredentialRegistry", "CredentialSBT"] as const;

/** Nơi frontend và backend đọc ABI + địa chỉ hợp đồng (được commit vào repo). */
const CONSUMERS = [
  path.join(REPO_ROOT, "frontend", "src", "contracts"),
  path.join(REPO_ROOT, "backend", "app", "contracts"),
];

export interface DeploymentRecord {
  network: string;
  chainId: number;
  deployer: string;
  deployedAt: string;
  startBlock: number;
  contracts: Record<(typeof CONTRACT_NAMES)[number], { address: string; txHash: string }>;
}

function writeJson(file: string, data: unknown) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
}

function readJson<T>(file: string, fallback: T): T {
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : fallback;
}

/** Ghi ABI mới nhất (từ artifacts) sang frontend/src/contracts/abi và backend/app/contracts/abi. */
export async function exportAbis() {
  for (const name of CONTRACT_NAMES) {
    const { abi } = await artifacts.readArtifact(name);
    for (const dir of CONSUMERS) writeJson(path.join(dir, "abi", `${name}.json`), abi);
  }
  console.log(`✔ Đã xuất ABI → ${CONSUMERS.map((d) => path.relative(REPO_ROOT, d)).join(", ")}`);
}

/**
 * Lưu kết quả deploy:
 *  - blockchain/deployments/<network>.json: bản ghi đầy đủ
 *  - <consumer>/deployments.json: địa chỉ theo chainId cho frontend/backend
 */
export function saveDeployment(record: DeploymentRecord) {
  writeJson(path.join(DEPLOYMENTS_DIR, `${record.network}.json`), record);

  for (const dir of CONSUMERS) {
    const file = path.join(dir, "deployments.json");
    const all = readJson<Record<string, unknown>>(file, {});
    all[String(record.chainId)] = {
      network: record.network,
      startBlock: record.startBlock,
      CredentialRegistry: record.contracts.CredentialRegistry.address,
      CredentialSBT: record.contracts.CredentialSBT.address,
    };
    writeJson(file, all);
  }
  console.log(`✔ Đã lưu địa chỉ hợp đồng (chainId ${record.chainId}) cho frontend & backend`);
}

export function loadDeployment(network: string): DeploymentRecord {
  const file = path.join(DEPLOYMENTS_DIR, `${network}.json`);
  if (!existsSync(file)) {
    throw new Error(`Chưa có ${path.relative(REPO_ROOT, file)} — hãy chạy deploy cho mạng "${network}" trước.`);
  }
  return JSON.parse(readFileSync(file, "utf8")) as DeploymentRecord;
}
