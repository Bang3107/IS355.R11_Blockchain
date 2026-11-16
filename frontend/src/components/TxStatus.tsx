import { explorerTxUrl } from "../config";
import type { TxState } from "../lib/tx";

/** Trạng thái giao dịch từ useTx(): chờ ký → chờ xác nhận → thành công / lỗi (kèm mã giao dịch, link Etherscan). */
export default function TxStatus({ state }: { state: TxState }) {
  if (state.status === "idle") return null;

  const hash = "hash" in state ? state.hash : undefined;
  const explorerUrl = hash ? explorerTxUrl(hash) : null;

  return (
    <div className={`tx tx-${state.status}`} role="status" aria-live="polite">
      {state.status === "signing" && (
        <p>
          <strong>{state.label}:</strong> mở MetaMask để xác nhận giao dịch…
        </p>
      )}
      {state.status === "pending" && (
        <p>
          <strong>{state.label}:</strong> đã gửi, đang chờ blockchain xác nhận…
        </p>
      )}
      {state.status === "success" && (
        <p>
          <span className="badge ok">Thành công</span> {state.label} (block {state.blockNumber})
        </p>
      )}
      {state.status === "error" && (
        <p>
          <span className="badge error">Không thực hiện được</span> {state.message}
        </p>
      )}
      {hash && (
        <p className="tx-hash">
          Mã giao dịch:{" "}
          {explorerUrl ? (
            <a href={explorerUrl} target="_blank" rel="noreferrer">
              <code>{hash}</code>
            </a>
          ) : (
            <code>{hash}</code>
          )}
        </p>
      )}
    </div>
  );
}
