import type { Eip1193Provider } from "ethers";

declare global {
  interface ImportMetaEnv {
    /** chainId đang dùng: 31337 (Hardhat local) hoặc 11155111 (Sepolia) */
    readonly VITE_CHAIN_ID?: string;
    /** RPC chỉ-đọc cho người không có ví (VD: nhà tuyển dụng dùng Verifier Tool) */
    readonly VITE_RPC_URL?: string;
    /** URL backend FastAPI (proxy upload IPFS + API xác thực) */
    readonly VITE_BACKEND_URL?: string;
    /** Gateway IPFS để tải file, kết thúc bằng /ipfs/ */
    readonly VITE_IPFS_GATEWAY?: string;
  }

  interface Window {
    /** Provider EIP-1193 do MetaMask inject */
    ethereum?: Eip1193Provider & {
      on?: (event: string, handler: (...args: unknown[]) => void) => void;
      removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
    };
  }
}

export {};
