import deploymentsJson from "./contracts/deployments.json";

export interface ChainInfo {
  chainId: number;
  name: string;
  /** Block explorer để mở giao dịch/hợp đồng (null với mạng local) */
  explorerUrl: string | null;
  defaultRpcUrl: string;
}

export const SUPPORTED_CHAINS: Record<number, ChainInfo> = {
  31337: {
    chainId: 31337,
    name: "Hardhat Localhost",
    explorerUrl: null,
    defaultRpcUrl: "http://127.0.0.1:8545",
  },
  11155111: {
    chainId: 11155111,
    name: "Sepolia Testnet",
    explorerUrl: "https://sepolia.etherscan.io",
    defaultRpcUrl: "https://ethereum-sepolia-rpc.publicnode.com",
  },
};

export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 31337);

export const CHAIN: ChainInfo = SUPPORTED_CHAINS[CHAIN_ID] ?? {
  chainId: CHAIN_ID,
  name: `Chain ${CHAIN_ID}`,
  explorerUrl: null,
  defaultRpcUrl: "http://127.0.0.1:8545",
};

export const RPC_URL = import.meta.env.VITE_RPC_URL || CHAIN.defaultRpcUrl;

export const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || "http://localhost:8000").replace(/\/+$/, "");

export const IPFS_GATEWAY = (import.meta.env.VITE_IPFS_GATEWAY || "https://gateway.pinata.cloud/ipfs/").replace(
  /\/*$/,
  "/",
);

export interface DeploymentInfo {
  network: string;
  /** Block deploy — dùng làm fromBlock khi truy vấn event */
  startBlock: number;
  CredentialRegistry: string;
  CredentialSBT: string;
}

/** Địa chỉ hợp đồng theo chainId — file do `npm run deploy:*` trong blockchain/ sinh ra. */
const deployments = deploymentsJson as Record<string, DeploymentInfo | undefined>;

export const DEPLOYMENT: DeploymentInfo | null = deployments[String(CHAIN_ID)] ?? null;

export function explorerTxUrl(txHash: string): string | null {
  return CHAIN.explorerUrl ? `${CHAIN.explorerUrl}/tx/${txHash}` : null;
}

export function explorerAddressUrl(address: string): string | null {
  return CHAIN.explorerUrl ? `${CHAIN.explorerUrl}/address/${address}` : null;
}
