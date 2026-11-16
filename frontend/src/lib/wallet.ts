import { BrowserProvider, getAddress, type Eip1193Provider, type JsonRpcSigner } from "ethers";
import { createContext, useContext } from "react";

import { CHAIN, type ChainInfo } from "../config";

/*
 * Kết nối ví MetaMask — Tiêu chí 2
 * Tài liệu: https://docs.ethers.org/v6/getting-started/#starting-connecting · EIP-1193 · EIP-3326 · EIP-3085
 *
 * Dùng trong trang:
 *
 *   const wallet = useWallet();
 *   if (!wallet.address) return <p>Hãy kết nối ví</p>;
 *   const registry = getRegistry(wallet.requireSigner());   // ném lỗi tiếng Việt nếu chưa kết nối / sai mạng
 *   await registry.issueCredential(req);
 *
 * Trạng thái ví nằm trong <WalletProvider> (components/WalletProvider.tsx), bọc toàn app ở main.tsx.
 * Gọi MetaMask qua `ethereum.request` thô (không qua ethers) để đọc đúng mã lỗi EIP-1193 (4001, 4902, -32002…).
 */

export type InjectedEthereum = NonNullable<Window["ethereum"]>;

export const METAMASK_DOWNLOAD_URL = "https://metamask.io/download/";

/** Mã lỗi EIP-1193 / MetaMask hay gặp */
export const RPC_ERROR = {
  USER_REJECTED: 4001,
  UNAUTHORIZED: 4100,
  UNRECOGNIZED_CHAIN: 4902,
  REQUEST_PENDING: -32002,
} as const;

export interface WalletConnection {
  provider: BrowserProvider;
  signer: JsonRpcSigner;
  /** Địa chỉ đã checksum (EIP-55) */
  address: string;
  chainId: number;
}

export interface WalletState {
  address: string | null;
  chainId: number | null;
  /** true khi ví đang ở đúng mạng CHAIN_ID trong config */
  isCorrectChain: boolean;
  connecting: boolean;
  error: string | null;
}

export interface WalletContextValue extends WalletState {
  /** Trình duyệt có MetaMask (window.ethereum) hay không */
  hasProvider: boolean;
  provider: BrowserProvider | null;
  signer: JsonRpcSigner | null;
  /** Mở MetaMask xin quyền truy cập tài khoản, rồi chuyển sang đúng mạng */
  connect: () => Promise<void>;
  /** Ngắt kết nối trên trang (và thu hồi quyền trong MetaMask nếu ví hỗ trợ) */
  disconnect: () => Promise<void>;
  /** Chuyển MetaMask sang mạng CHAIN_ID (thêm mạng nếu ví chưa có) */
  switchChain: () => Promise<void>;
  /** Signer để gửi giao dịch; ném lỗi tiếng Việt nếu chưa kết nối hoặc sai mạng */
  requireSigner: () => JsonRpcSigner;
}

export class WalletError extends Error {
  readonly code?: number | string;

  constructor(message: string, code?: number | string) {
    super(message);
    this.name = "WalletError";
    this.code = code;
  }
}

/** window.ethereum nếu có (null khi chạy test/SSR hoặc chưa cài MetaMask). */
export function getInjectedEthereum(): InjectedEthereum | null {
  return typeof window !== "undefined" && window.ethereum ? window.ethereum : null;
}

/**
 * Lấy mã lỗi từ lỗi EIP-1193 thô (`err.code`), lỗi MetaMask mobile (`err.data.originalError.code`)
 * hoặc lỗi đã được ethers bọc (`err.info.error.code`, `err.error.code`).
 */
export function rpcErrorCode(err: unknown): number | string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const e = err as {
    code?: unknown;
    data?: { originalError?: { code?: unknown } };
    info?: { error?: { code?: unknown } };
    error?: { code?: unknown };
  };
  const candidates = [e.data?.originalError?.code, e.info?.error?.code, e.error?.code, e.code];
  for (const c of candidates) {
    if (typeof c === "number" || typeof c === "string") return c;
  }
  return undefined;
}

/** Chuyển lỗi ví thành thông báo tiếng Việt cho người dùng. */
export function walletErrorMessage(err: unknown): string {
  switch (rpcErrorCode(err)) {
    case RPC_ERROR.USER_REJECTED:
    case "ACTION_REJECTED":
      return "Bạn đã từ chối yêu cầu trong MetaMask";
    case RPC_ERROR.REQUEST_PENDING:
      return "MetaMask đang có một yêu cầu chờ xử lý — mở tiện ích MetaMask để xác nhận";
    case RPC_ERROR.UNAUTHORIZED:
      return "MetaMask chưa cho phép trang này truy cập tài khoản — bấm “Kết nối ví”";
  }
  if (err instanceof Error && err.message) return err.message;
  return "Lỗi không xác định khi làm việc với MetaMask";
}

/** "0x7a69" | 31337 | "31337" → 31337 */
export function parseChainId(value: unknown): number {
  const id = typeof value === "string" ? Number.parseInt(value, value.startsWith("0x") ? 16 : 10) : Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new WalletError(`chainId không hợp lệ: ${String(value)}`);
  return id;
}

/** 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 → 0xf39F…2266 */
export function shortenAddress(address: string, chars = 4): string {
  return address.length <= 2 + chars * 2 ? address : `${address.slice(0, 2 + chars)}…${address.slice(-chars)}`;
}

export async function getChainId(ethereum: Eip1193Provider): Promise<number> {
  return parseChainId(await ethereum.request({ method: "eth_chainId" }));
}

/** Tài khoản trang đã được cấp quyền trước đó — KHÔNG mở popup (dùng để tự kết nối lại khi tải trang). */
export async function getAuthorizedAccounts(ethereum: Eip1193Provider): Promise<string[]> {
  return toAccounts(await ethereum.request({ method: "eth_accounts" }));
}

/** Mở popup MetaMask xin quyền truy cập tài khoản. */
export async function requestAccounts(ethereum: Eip1193Provider): Promise<string[]> {
  const accounts = toAccounts(await ethereum.request({ method: "eth_requestAccounts" }));
  if (accounts.length === 0) throw new WalletError("MetaMask không trả về tài khoản nào — hãy mở khóa ví rồi thử lại");
  return accounts;
}

/** Tham số wallet_addEthereumChain (EIP-3085) cho mạng trong config. */
export function addChainParams(chain: ChainInfo) {
  return {
    chainId: toHexChainId(chain.chainId),
    chainName: chain.name,
    rpcUrls: [chain.defaultRpcUrl],
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    ...(chain.explorerUrl && { blockExplorerUrls: [chain.explorerUrl] }),
  };
}

/**
 * Đảm bảo MetaMask đang ở mạng `chain` (mặc định CHAIN_ID trong config).
 *  - Sai mạng → wallet_switchEthereumChain; lỗi 4902 (ví chưa có mạng) → wallet_addEthereumChain.
 *  - Người dùng từ chối → ném lại lỗi gốc (dùng walletErrorMessage để hiển thị).
 */
export async function ensureExpectedChain(ethereum: Eip1193Provider, chain: ChainInfo = CHAIN): Promise<void> {
  if ((await getChainId(ethereum)) === chain.chainId) return;

  try {
    await ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: toHexChainId(chain.chainId) }] });
  } catch (err) {
    if (rpcErrorCode(err) !== RPC_ERROR.UNRECOGNIZED_CHAIN) throw err;
    await ethereum.request({ method: "wallet_addEthereumChain", params: [addChainParams(chain)] });
  }

  if ((await getChainId(ethereum)) !== chain.chainId) {
    throw new WalletError(`MetaMask chưa chuyển sang mạng ${chain.name} (chainId ${chain.chainId})`);
  }
}

/** Tạo provider + signer ethers cho `address` (provider "any" → không lỗi khi người dùng đổi mạng). */
export async function createConnection(ethereum: Eip1193Provider, address: string): Promise<WalletConnection> {
  const provider = new BrowserProvider(ethereum, "any");
  const checksummed = getAddress(address);
  const signer = await provider.getSigner(checksummed);
  return { provider, signer, address: checksummed, chainId: await getChainId(ethereum) };
}

/**
 * Kết nối MetaMask một lần (không cần React): xin quyền → chuyển đúng mạng → trả về signer.
 * Trong component nên dùng useWallet() thay vì gọi trực tiếp.
 */
export async function connectWallet(
  ethereum: Eip1193Provider | null = getInjectedEthereum(),
  chain: ChainInfo = CHAIN,
): Promise<WalletConnection> {
  if (!ethereum) throw new WalletError("Không tìm thấy MetaMask — hãy cài tiện ích MetaMask rồi tải lại trang");
  const [account] = await requestAccounts(ethereum);
  await ensureExpectedChain(ethereum, chain);
  return createConnection(ethereum, account);
}

export const WalletContext = createContext<WalletContextValue | null>(null);

/** Trạng thái ví dùng chung toàn app — phải nằm trong <WalletProvider>. */
export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet() phải được dùng bên trong <WalletProvider> (xem main.tsx)");
  return ctx;
}

function toHexChainId(chainId: number): string {
  return `0x${chainId.toString(16)}`;
}

function toAccounts(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((a): a is string => typeof a === "string") : [];
}
