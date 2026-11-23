import { useEffect, useState } from "react";

import { decryptFile } from "../lib/crypto";
import { fetchFromIpfs } from "../lib/ipfs";

/*
 * Xem bảng điểm đã mã hóa — Tiêu chí 2 (mã hóa) + 3 · Phụ trách: Bảo
 * Dùng ở Portfolio (khóa lấy từ gói bí mật) và Verifier (khóa lấy từ fragment #k của link chia sẻ):
 *
 *   <TranscriptViewer
 *     transcriptCID={credential.transcriptCID}
 *     iv={metadata.credential.transcript.iv}
 *     mimeType={metadata.credential.transcript.mimeType}
 *     transcriptKey={secret.transcriptKey}
 *   />
 *
 * Tải ciphertext từ IPFS → giải mã AES-GCM ngay trên trình duyệt → mở file gốc. Khóa không gửi đi đâu.
 */

interface Props {
  transcriptCID: string;
  /** IV base64url — công khai, nằm trong metadata.credential.transcript.iv */
  iv: string;
  /** Loại file gốc trước khi mã hóa (metadata.credential.transcript.mimeType) */
  mimeType: string;
  /** Khóa AES base64url từ gói bí mật / link chia sẻ; không có → hiển thị hướng dẫn */
  transcriptKey?: string | null;
}

type ViewState =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "ok"; url: string }
  | { state: "error"; message: string };

export default function TranscriptViewer({ transcriptCID, iv, mimeType, transcriptKey }: Props) {
  const [view, setView] = useState<ViewState>({ state: "idle" });
  const url = view.state === "ok" ? view.url : undefined;

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  if (!transcriptCID) return null;

  async function open() {
    if (!transcriptKey) return;
    setView({ state: "loading" });
    try {
      const cipher = await fetchFromIpfs(transcriptCID);
      const plain = await decryptFile(cipher, transcriptKey, iv, mimeType);
      const objectUrl = URL.createObjectURL(plain);
      setView({ state: "ok", url: objectUrl });
      window.open(objectUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setView({ state: "error", message: (err as Error).message });
    }
  }

  return (
    <section className="card">
      <h3>Bảng điểm (đã mã hóa AES-GCM-256)</h3>
      {!transcriptKey ? (
        <p className="lead">
          Cần khóa giải mã trong “gói bí mật” (hoặc link chia sẻ có kèm khóa) để xem bảng điểm.
        </p>
      ) : (
        <div className="actions">
          <button type="button" className="btn" onClick={open} disabled={view.state === "loading"}>
            {view.state === "loading" ? "Đang tải & giải mã..." : "Xem bảng điểm"}
          </button>
          {view.state === "ok" && (
            <a href={view.url} target="_blank" rel="noreferrer" download={`bang-diem${extensionOf(mimeType)}`}>
              Tải bảng điểm đã giải mã
            </a>
          )}
        </div>
      )}
      {view.state === "error" && (
        <p>
          <span className="badge error">Lỗi</span> {view.message}
        </p>
      )}
    </section>
  );
}

function extensionOf(mimeType: string): string {
  return { "application/pdf": ".pdf", "image/png": ".png", "image/jpeg": ".jpg" }[mimeType] ?? "";
}
