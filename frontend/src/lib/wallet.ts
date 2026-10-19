import type { BrowserProvider, JsonRpcSigner } from "ethers";

import { todo } from "./todo";

/*
 * Kết nối ví MetaMask — Tiêu chí 2 · Phụ trách: Hương
 * Tài liệu: https://docs.ethers.org/v6/getting-started/#starting-connecting
 */

export interface WalletConnection {
  provider: BrowserProvider;
  signer: JsonRpcSigner;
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

/**
 * TODO(huong): Yêu cầu MetaMask kết nối và trả về signer.
 *  - Không có window.ethereum → ném lỗi "Hãy cài MetaMask".
 *  - new BrowserProvider(window.ethereum) → provider.send("eth_requestAccounts", []) → provider.getSigner().
 *  - Gọi ensureExpectedChain() trước khi trả về.
 */
export async function connectWallet(): Promise<WalletConnection> {
  return todo("huong", "connectWallet()");
}

/**
 * TODO(huong): Đảm bảo MetaMask đang ở mạng CHAIN_ID.
 *  - Sai mạng → wallet_switchEthereumChain; lỗi 4902 (chưa có mạng) → wallet_addEthereumChain
 *    với thông tin từ SUPPORTED_CHAINS trong config.ts.
 */
export async function ensureExpectedChain(provider: BrowserProvider): Promise<void> {
  return todo("huong", "ensureExpectedChain()", provider);
}

/**
 * TODO(huong): React hook quản lý trạng thái ví cho toàn app.
 *  - Lắng nghe "accountsChanged" / "chainChanged" để cập nhật state (nhớ removeListener khi unmount).
 *  - Trả về { ...WalletState, connect, disconnect, signer }.
 *  - Gợi ý: đặt trong React Context để mọi trang dùng chung.
 */
export function useWallet(): WalletState & { connect: () => Promise<void> } {
  return todo("huong", "useWallet()");
}
