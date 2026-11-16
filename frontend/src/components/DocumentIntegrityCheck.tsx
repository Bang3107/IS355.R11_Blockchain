import { useEffect, useRef, useState, type DragEvent } from "react";

import { checkFileIntegrity } from "../lib/crypto";
import { ipfsUrl, retrieveAndVerifyDocument } from "../lib/ipfs";

/*
 * Kiểm tra toàn vẹn file bằng — Tiêu chí 3 · Phụ trách: Bảo
 * Gắn vào Verifier (và Portfolio) sau khi đã có credential từ verifyCredential():
 *
 *   <DocumentIntegrityCheck documentCID={credential.documentCID} documentHash={credential.documentHash} />
 *
 * 1. Retrieve: tải file gốc theo documentCID trên IPFS → SHA-256 → so với documentHash on-chain.
 * 2. Kéo-thả file PDF/ảnh ứng viên gửi qua email → SHA-256 → so documentHash (phát hiện bị sửa).
 */

type CheckState =
  | { state: "idle" }
  | { state: "loading"; source: Source }
  | { state: "done"; source: Source; match: boolean; actual: string; fileName?: string; objectUrl?: string }
  | { state: "error"; source: Source; message: string };

type Source = "ipfs" | "upload";

const SOURCE_LABEL: Record<Source, string> = {
  ipfs: "File gốc tải từ IPFS",
  upload: "File ứng viên cung cấp",
};

export default function DocumentIntegrityCheck({ documentCID, documentHash }: { documentCID: string; documentHash: string }) {
  const [check, setCheck] = useState<CheckState>({ state: "idle" });
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrl = check.state === "done" ? check.objectUrl : undefined;

  // Giải phóng object URL cũ khi có kết quả mới / unmount
  useEffect(() => () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  async function retrieve() {
    setCheck({ state: "loading", source: "ipfs" });
    try {
      const res = await retrieveAndVerifyDocument(documentCID, documentHash);
      setCheck({ state: "done", source: "ipfs", match: res.match, actual: res.actual, objectUrl: URL.createObjectURL(res.file) });
    } catch (err) {
      setCheck({ state: "error", source: "ipfs", message: (err as Error).message });
    }
  }

  async function checkLocal(file: File | undefined) {
    if (!file) return;
    setCheck({ state: "loading", source: "upload" });
    try {
      const res = await checkFileIntegrity(file, documentHash);
      setCheck({ state: "done", source: "upload", match: res.match, actual: res.actual, fileName: file.name });
    } catch (err) {
      setCheck({ state: "error", source: "upload", message: (err as Error).message });
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    void checkLocal(e.dataTransfer.files[0]);
  }

  return (
    <section className="card">
      <h3>Kiểm tra toàn vẹn file bằng</h3>
      <dl className="kv">
        <dt>documentHash (on-chain)</dt>
        <dd>
          <code>{documentHash}</code>
        </dd>
        <dt>documentCID</dt>
        <dd>
          <a href={ipfsUrl(documentCID)} target="_blank" rel="noreferrer">
            <code>{documentCID}</code>
          </a>
        </dd>
      </dl>

      <div className="actions">
        <button type="button" className="btn" onClick={retrieve} disabled={check.state === "loading"}>
          Retrieve từ IPFS &amp; đối chiếu
        </button>
      </div>

      <div
        className={`dropzone${dragging ? " dragging" : ""}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        Kéo-thả file PDF/ảnh ứng viên gửi qua email vào đây (hoặc bấm để chọn) — file chỉ được băm trên trình duyệt, không
        upload đi đâu.
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          hidden
          onChange={(e) => void checkLocal(e.target.files?.[0])}
        />
      </div>

      {check.state === "loading" && <p>Đang {check.source === "ipfs" ? "tải từ IPFS và " : ""}tính SHA-256...</p>}
      {check.state === "error" && (
        <p>
          <span className="badge error">Lỗi</span> {check.message}
        </p>
      )}
      {check.state === "done" && (
        <div>
          <p>
            {check.match ? (
              <span className="badge ok">Khớp — file nguyên vẹn</span>
            ) : (
              <span className="badge error">Không khớp — file đã bị chỉnh sửa hoặc không phải bản gốc</span>
            )}{" "}
            {SOURCE_LABEL[check.source]}
            {check.fileName && (
              <>
                : <code>{check.fileName}</code>
              </>
            )}
          </p>
          <dl className="kv">
            <dt>SHA-256 tính được</dt>
            <dd>
              <code>{check.actual}</code>
            </dd>
          </dl>
          {check.objectUrl && (
            <p>
              <a href={check.objectUrl} target="_blank" rel="noreferrer">
                Mở file bằng gốc
              </a>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
