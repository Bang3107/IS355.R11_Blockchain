import { CHAIN, explorerAddressUrl } from "../config";
import { METAMASK_DOWNLOAD_URL, shortenAddress, useWallet } from "../lib/wallet";

/** Nút ví trên header: chưa cài MetaMask → chưa kết nối → sai mạng → đã kết nối (địa chỉ rút gọn + Ngắt). */
export default function WalletButton() {
  const wallet = useWallet();

  if (!wallet.hasProvider) {
    return (
      <a className="btn btn-sm" href={METAMASK_DOWNLOAD_URL} target="_blank" rel="noreferrer">
        Cài MetaMask
      </a>
    );
  }

  const errorLine = wallet.error && (
    <span className="wallet-error" role="alert">
      {wallet.error}
    </span>
  );

  if (!wallet.address) {
    return (
      <div className="wallet">
        <button type="button" className="btn btn-sm" onClick={() => void wallet.connect()} disabled={wallet.connecting}>
          {wallet.connecting ? "Đang kết nối..." : "Kết nối ví"}
        </button>
        {errorLine}
      </div>
    );
  }

  const explorerUrl = explorerAddressUrl(wallet.address);
  const short = <code>{shortenAddress(wallet.address)}</code>;

  return (
    <div className="wallet">
      {!wallet.isCorrectChain && (
        <button
          type="button"
          className="btn btn-sm btn-warn"
          onClick={() => void wallet.switchChain()}
          title={`Ví đang ở chainId ${wallet.chainId ?? "?"} — ứng dụng dùng ${CHAIN.name} (chainId ${CHAIN.chainId})`}
        >
          Sai mạng — đổi mạng
        </button>
      )}
      <span className="wallet-address" title={wallet.address}>
        <span className={`dot ${wallet.isCorrectChain ? "ok" : "warn"}`} aria-hidden="true" />
        {explorerUrl ? (
          <a href={explorerUrl} target="_blank" rel="noreferrer">
            {short}
          </a>
        ) : (
          short
        )}
      </span>
      <button type="button" className="btn-link" onClick={() => void wallet.disconnect()}>
        Ngắt
      </button>
      {errorLine}
    </div>
  );
}
