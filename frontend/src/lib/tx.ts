import type { ContractTransactionResponse, TransactionReceipt } from "ethers";
import { useCallback, useState } from "react";

import { getReadProvider } from "./contracts";
import { contractErrorMessage } from "./errors";

/*
 * Gửi giao dịch qua MetaMask và theo dõi trạng thái — dùng chung cho Quản trị, phát hành, thu hồi:
 *
 *   const wallet = useWallet();
 *   const tx = useTx();
 *   const receipt = await tx.run("Thêm đơn vị phát hành", () =>
 *     getRegistry(wallet.requireSigner()).addIssuer(account, name, type, website),
 *   );
 *   if (receipt) reload();            // null = lỗi, thông báo tiếng Việt đã nằm trong tx.state
 *
 *   <TxStatus state={tx.state} />     // components/TxStatus.tsx
 */

export type TxState =
  | { status: "idle" }
  | { status: "signing"; label: string }
  | { status: "pending"; label: string; hash: string }
  | { status: "success"; label: string; hash: string; blockNumber: number }
  | { status: "error"; label: string; message: string; hash?: string };

/**
 * RPC chỉ-đọc (dùng để tải lại bảng dữ liệu) có thể chậm hơn RPC của MetaMask vài block trên Sepolia —
 * chờ nó thấy giao dịch rồi mới báo thành công, để dữ liệu tải lại không bị cũ.
 */
const READ_SYNC_TIMEOUT_MS = 20_000;

export function useTx() {
  const [state, setState] = useState<TxState>({ status: "idle" });

  const run = useCallback(
    async (label: string, send: () => Promise<ContractTransactionResponse>): Promise<TransactionReceipt | null> => {
      setState({ status: "signing", label });
      let hash: string | undefined;
      try {
        const tx = await send();
        hash = tx.hash;
        setState({ status: "pending", label, hash });
        const receipt = await tx.wait();
        if (!receipt) throw new Error("Không nhận được biên nhận giao dịch");
        await getReadProvider()
          .waitForTransaction(receipt.hash, 1, READ_SYNC_TIMEOUT_MS)
          .catch(() => null);
        setState({ status: "success", label, hash: receipt.hash, blockNumber: receipt.blockNumber });
        return receipt;
      } catch (err) {
        setState({ status: "error", label, message: contractErrorMessage(err), hash });
        return null;
      }
    },
    [],
  );

  const reset = useCallback(() => setState({ status: "idle" }), []);
  const busy = state.status === "signing" || state.status === "pending";

  return { state, busy, run, reset };
}
