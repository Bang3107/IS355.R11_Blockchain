import { useState } from "react";

import { buildSbtImportInfo, watchSbtInMetaMask } from "../lib/sbt";

/*
 * Hướng dẫn thêm Soulbound Token vào MetaMask — Tiêu chí 4 · Phụ trách: Vũ
 * Gắn vào User Portfolio trong phần chi tiết chứng chỉ:
 *
 *   <ImportSbtGuide tokenId={credential.id} />
 */

type WatchState =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "ok"; added: boolean }
  | { state: "error"; message: string };

export default function ImportSbtGuide({ tokenId }: { tokenId: bigint | number }) {
  const info = buildSbtImportInfo(tokenId);
  const [copied, setCopied] = useState<"address" | "tokenId" | null>(null);
  const [watch, setWatch] = useState<WatchState>({ state: "idle" });

  async function copy(text: string, field: "address" | "tokenId") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(field);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }

  async function addToMetaMask() {
    setWatch({ state: "loading" });
    try {
      const added = await watchSbtInMetaMask(tokenId);
      setWatch({ state: "ok", added });
    } catch (err) {
      setWatch({ state: "error", message: (err as Error).message });
    }
  }

  return (
    <section className="card">
      <h3>Thêm NFT bằng cấp vào MetaMask</h3>
      <p className="lead">
        Mỗi chứng chỉ là một Soulbound Token (<code>{info.tokenStandard}</code>) gắn cố định với ví của bạn trên mạng{" "}
        <strong>{info.chainName}</strong>.
      </p>

      <dl className="kv">
        <dt>Địa chỉ CredentialSBT</dt>
        <dd className="inline-copy">
          <code>{info.contractAddress ?? "Chưa deploy trên mạng hiện tại"}</code>
          {info.contractAddress && (
            <button
              type="button"
              className="btn secondary"
              onClick={() => copy(info.contractAddress!, "address")}
            >
              {copied === "address" ? "Đã chép" : "Sao chép"}
            </button>
          )}
        </dd>
        <dt>Token ID</dt>
        <dd className="inline-copy">
          <code>{info.tokenId}</code>
          <button type="button" className="btn secondary" onClick={() => copy(info.tokenId, "tokenId")}>
            {copied === "tokenId" ? "Đã chép" : "Sao chép"}
          </button>
        </dd>
      </dl>

      <div className="actions">
        <button
          type="button"
          className="btn"
          onClick={addToMetaMask}
          disabled={!info.contractAddress || watch.state === "loading"}
        >
          {watch.state === "loading" ? "Đang gửi yêu cầu..." : "Thêm NFT vào MetaMask"}
        </button>
        {info.explorerTokenUrl && (
          <a href={info.explorerTokenUrl} target="_blank" rel="noreferrer">
            Xem NFT trên Etherscan
          </a>
        )}
      </div>

      {watch.state === "ok" && (
        <p>
          <span className="badge ok">
            {watch.added ? "Đã gửi yêu cầu thêm NFT vào MetaMask" : "MetaMask đã ghi nhận yêu cầu"}
          </span>
        </p>
      )}
      {watch.state === "error" && (
        <p>
          <span className="badge error">Lưu ý</span> {watch.message}
        </p>
      )}

      <ol className="guide-steps">
        <li>
          Mở MetaMask và đảm bảo đang chọn đúng mạng <strong>{info.chainName}</strong> (chainId{" "}
          <code>{info.chainId}</code>).
        </li>
        <li>
          Chuyển sang tab <strong>NFTs</strong> → bấm <strong>Import NFT</strong>.
        </li>
        <li>
          Dán <strong>Địa chỉ CredentialSBT</strong> và <strong>Token ID</strong> ở trên rồi bấm <strong>Add</strong>.
        </li>
        <li>
          Kiểm tra tên token <code>VeriCred Credential (VCRED)</code>, thuộc tính và ảnh đọc từ{" "}
          <code>tokenURI (ipfs://…)</code>.
        </li>
      </ol>
    </section>
  );
}
