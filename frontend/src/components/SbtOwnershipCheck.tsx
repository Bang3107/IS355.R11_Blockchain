import { useEffect, useState, type FormEvent } from "react";

import { DEPLOYMENT, explorerAddressUrl } from "../config";
import { verifySbtOwnership, type SbtOwnershipResult } from "../lib/sbt";

/*
 * Kiểm tra quyền sở hữu Soulbound Token — Tiêu chí 4 · Phụ trách: Vũ
 * Gắn vào Verifier Tool sau khi verifyCredential() tìm thấy chứng chỉ:
 *
 *   <SbtOwnershipCheck tokenId={credential.id} expectedHolder={holderFromLink ?? credential.holder} />
 *
 * Gọi trực tiếp CredentialSBT.checkOwnership(holder, tokenId) và locked(tokenId) qua RPC chỉ-đọc.
 */

interface Props {
  tokenId: bigint | number;
  /** Địa chỉ ví ứng viên (lấy từ link chia sẻ ?holder=… hoặc trường holder của chứng chỉ) */
  expectedHolder?: string;
}

type CheckState =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "done"; result: SbtOwnershipResult }
  | { state: "error"; message: string };

export default function SbtOwnershipCheck({ tokenId, expectedHolder = "" }: Props) {
  return (
    <SbtOwnershipCheckInner
      key={`${tokenId.toString()}:${expectedHolder}`}
      tokenId={tokenId}
      expectedHolder={expectedHolder}
    />
  );
}

function SbtOwnershipCheckInner({ tokenId, expectedHolder = "" }: Props) {
  const [address, setAddress] = useState(expectedHolder);
  const [check, setCheck] = useState<CheckState>(() =>
    expectedHolder.trim() ? { state: "loading" } : { state: "idle" },
  );

  useEffect(() => {
    if (!expectedHolder.trim()) return;

    let cancelled = false;
    void verifySbtOwnership(expectedHolder, tokenId)
      .then((result) => {
        if (!cancelled) setCheck({ state: "done", result });
      })
      .catch((err) => {
        if (!cancelled) setCheck({ state: "error", message: (err as Error).message });
      });

    return () => {
      cancelled = true;
    };
  }, [expectedHolder, tokenId]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setCheck({ state: "loading" });
    try {
      const result = await verifySbtOwnership(address, tokenId);
      setCheck({ state: "done", result });
    } catch (err) {
      setCheck({ state: "error", message: (err as Error).message });
    }
  }

  const sbtExplorer = DEPLOYMENT ? explorerAddressUrl(DEPLOYMENT.CredentialSBT) : null;

  return (
    <section className="card">
      <h3>Quyền sở hữu Soulbound Token (ERC-721 + ERC-5192)</h3>
      <dl className="kv">
        <dt>Token ID</dt>
        <dd>
          <code>#{tokenId.toString()}</code>
        </dd>
        {DEPLOYMENT && (
          <>
            <dt>CredentialSBT</dt>
            <dd>
              {sbtExplorer ? (
                <a href={sbtExplorer} target="_blank" rel="noreferrer">
                  <code>{DEPLOYMENT.CredentialSBT}</code>
                </a>
              ) : (
                <code>{DEPLOYMENT.CredentialSBT}</code>
              )}
            </dd>
          </>
        )}
      </dl>

      <form className="input-row" onSubmit={onSubmit}>
        <input
          type="text"
          className="input"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Nhập địa chỉ ví ứng viên (0x…)"
          aria-label="Địa chỉ ví ứng viên"
        />
        <button type="submit" className="btn" disabled={check.state === "loading"}>
          {check.state === "loading" ? "Đang kiểm tra..." : "Kiểm tra checkOwnership()"}
        </button>
      </form>

      {check.state === "done" && (
        <div className="sbt-status">
          <p>
            <span className={`badge ${check.result.owns ? "ok" : "error"}`}>
              {check.result.owns
                ? "Ví ứng viên đang nắm giữ SBT của bằng này"
                : "Ví này KHÔNG nắm giữ SBT của bằng này"}
            </span>{" "}
            {check.result.locked && <span className="badge ok">ERC-5192: Đã khóa chuyển nhượng</span>}
          </p>
          {!check.result.owns && check.result.ownerAddress && (
            <p className="lead">
              Ví chủ sở hữu thực tế on-chain: <code>{check.result.ownerAddress}</code>
            </p>
          )}
        </div>
      )}

      {check.state === "error" && (
        <p>
          <span className="badge error">Lỗi</span> {check.message}
        </p>
      )}
    </section>
  );
}
