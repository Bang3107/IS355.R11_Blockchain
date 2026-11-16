import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { CHAIN, CHAIN_ID } from "../config";
import {
  WalletContext,
  WalletError,
  createConnection,
  ensureExpectedChain,
  getAuthorizedAccounts,
  getChainId,
  getInjectedEthereum,
  parseChainId,
  requestAccounts,
  walletErrorMessage,
  type WalletConnection,
  type WalletContextValue,
} from "../lib/wallet";

/*
 * Trạng thái ví MetaMask dùng chung toàn app — bọc <App> trong main.tsx, đọc bằng useWallet().
 *  - Tải trang: tự kết nối lại nếu trang đã được cấp quyền (eth_accounts, KHÔNG mở popup),
 *    trừ khi người dùng đã bấm "Ngắt" (ghi nhớ trong localStorage).
 *  - Lắng nghe accountsChanged / chainChanged để cập nhật địa chỉ, signer và cảnh báo sai mạng.
 */

const DISCONNECTED_KEY = "vericred.wallet.disconnected";
/** MetaMask có thể inject window.ethereum muộn (mobile, trình duyệt chậm) → chờ tối đa chừng này */
const LATE_INJECT_TIMEOUT_MS = 3000;

export default function WalletProvider({ children }: { children: ReactNode }) {
  const [ethereum, setEthereum] = useState(getInjectedEthereum);
  const [connection, setConnection] = useState<WalletConnection | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Tăng mỗi lần đổi/ngắt tài khoản → bỏ qua kết quả createConnection() cũ về muộn */
  const attachSeq = useRef(0);

  const attach = useCallback(
    async (account: string | undefined) => {
      const seq = ++attachSeq.current;
      if (!ethereum || !account) {
        setConnection(null);
        return;
      }
      const conn = await createConnection(ethereum, account);
      if (seq === attachSeq.current) {
        setConnection(conn);
        setChainId(conn.chainId);
      }
    },
    [ethereum],
  );

  // MetaMask inject muộn → bắt sự kiện "ethereum#initialized" (hoặc thử lại sau vài giây)
  useEffect(() => {
    if (ethereum) return;
    const retry = () => setEthereum(getInjectedEthereum());
    window.addEventListener("ethereum#initialized", retry, { once: true });
    const timer = setTimeout(retry, LATE_INJECT_TIMEOUT_MS);
    return () => {
      window.removeEventListener("ethereum#initialized", retry);
      clearTimeout(timer);
    };
  }, [ethereum]);

  // Trạng thái ban đầu + lắng nghe sự kiện của ví
  useEffect(() => {
    if (!ethereum) return;
    let cancelled = false;

    void (async () => {
      try {
        const id = await getChainId(ethereum);
        if (cancelled) return;
        setChainId(id);
        if (readDisconnected()) return;
        const [account] = await getAuthorizedAccounts(ethereum);
        if (!cancelled && account) await attach(account);
      } catch (err) {
        if (!cancelled) setError(walletErrorMessage(err));
      }
    })();

    const onAccountsChanged = (...args: unknown[]) => {
      const accounts = Array.isArray(args[0]) ? args[0].filter((a): a is string => typeof a === "string") : [];
      if (accounts.length === 0) {
        // Người dùng khóa ví / thu hồi quyền của trang
        void attach(undefined);
        return;
      }
      if (readDisconnected()) return;
      setError(null);
      attach(accounts[0]).catch((err: unknown) => setError(walletErrorMessage(err)));
    };

    const onChainChanged = (...args: unknown[]) => {
      try {
        setChainId(parseChainId(args[0]));
        setError(null);
      } catch (err) {
        setError(walletErrorMessage(err));
      }
    };

    ethereum.on?.("accountsChanged", onAccountsChanged);
    ethereum.on?.("chainChanged", onChainChanged);
    return () => {
      cancelled = true;
      ethereum.removeListener?.("accountsChanged", onAccountsChanged);
      ethereum.removeListener?.("chainChanged", onChainChanged);
    };
  }, [ethereum, attach]);

  const connect = useCallback(async () => {
    if (!ethereum) {
      setError("Không tìm thấy MetaMask — hãy cài tiện ích MetaMask rồi tải lại trang");
      return;
    }
    setConnecting(true);
    setError(null);
    try {
      const [account] = await requestAccounts(ethereum);
      writeDisconnected(false);
      await attach(account);
      // Đã có tài khoản; sai mạng thì đề nghị chuyển. Người dùng từ chối vẫn giữ kết nối và thấy nút "chuyển mạng".
      try {
        await ensureExpectedChain(ethereum);
      } catch (err) {
        setError(walletErrorMessage(err));
      }
      setChainId(await getChainId(ethereum));
    } catch (err) {
      setError(walletErrorMessage(err));
    } finally {
      setConnecting(false);
    }
  }, [ethereum, attach]);

  const disconnect = useCallback(async () => {
    writeDisconnected(true);
    setError(null);
    await attach(undefined);
    // MetaMask hỗ trợ thu hồi quyền (EIP-2255); ví không hỗ trợ thì trang vẫn "quên" ví nhờ cờ localStorage
    try {
      await ethereum?.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] });
    } catch {
      /* bỏ qua */
    }
  }, [ethereum, attach]);

  const switchChain = useCallback(async () => {
    if (!ethereum) return;
    setError(null);
    try {
      await ensureExpectedChain(ethereum);
      setChainId(await getChainId(ethereum));
    } catch (err) {
      setError(walletErrorMessage(err));
    }
  }, [ethereum]);

  const requireSigner = useCallback(() => {
    if (!connection) throw new WalletError("Chưa kết nối ví — bấm “Kết nối ví” ở góc trên bên phải");
    if (chainId !== CHAIN_ID) throw new WalletError(`Ví đang ở sai mạng — hãy chuyển MetaMask sang ${CHAIN.name}`);
    return connection.signer;
  }, [connection, chainId]);

  const value = useMemo<WalletContextValue>(
    () => ({
      address: connection?.address ?? null,
      chainId,
      isCorrectChain: chainId === CHAIN_ID,
      connecting,
      error,
      hasProvider: ethereum !== null,
      provider: connection?.provider ?? null,
      signer: connection?.signer ?? null,
      connect,
      disconnect,
      switchChain,
      requireSigner,
    }),
    [connection, chainId, connecting, error, ethereum, connect, disconnect, switchChain, requireSigner],
  );

  return <WalletContext value={value}>{children}</WalletContext>;
}

function readDisconnected(): boolean {
  try {
    return localStorage.getItem(DISCONNECTED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeDisconnected(disconnected: boolean): void {
  try {
    if (disconnected) localStorage.setItem(DISCONNECTED_KEY, "1");
    else localStorage.removeItem(DISCONNECTED_KEY);
  } catch {
    // localStorage bị chặn (chế độ riêng tư…) → chỉ mất tính năng ghi nhớ "Ngắt"
  }
}
