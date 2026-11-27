import { Html5Qrcode } from "html5-qrcode";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { cameraErrorMessage } from "../lib/verifier";

/*
 * Quét mã QR bằng camera (html5-qrcode) — Tiêu chí 2 · Phụ trách: Hương
 * Dùng ở Verifier Tool (nhà tuyển dụng quét QR ứng viên đưa — điện thoại: camera sau) và User Portfolio
 * (người học quét QR “gói bí mật” trường giao). Máy không có camera → chọn ảnh chụp mã QR.
 *
 *   {scanning && <QrScanner onResult={(text) => ...} onCancel={() => setScanning(false)} />}
 *
 * Mỗi lần mount tạo một <div> riêng cho html5-qrcode (thư viện xóa innerHTML khi clear()),
 * nên React StrictMode mount 2 lần cũng không làm 2 camera chồng lên nhau.
 */

interface Props {
  /** Nội dung mã QR đọc được (gọi đúng 1 lần) */
  onResult: (text: string) => void;
  onCancel: () => void;
  /** Câu hướng dẫn khi camera đang quét (mặc định: câu dành cho nhà tuyển dụng ở Verifier) */
  hint?: string;
}

type CameraState = "starting" | "scanning" | "error";

let readerSeq = 0;

export default function QrScanner({ onResult, onCancel, hint = "Đưa mã QR của ứng viên vào giữa khung hình." }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onResultRef = useRef(onResult);
  const [camera, setCamera] = useState<CameraState>("starting");
  const [error, setError] = useState<string | null>(null);
  const [scanningFile, setScanningFile] = useState(false);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let active = true;
    const element = document.createElement("div");
    element.id = `qr-reader-${++readerSeq}`;
    host.appendChild(element);

    const scanner = new Html5Qrcode(element.id, false);
    let started: Promise<unknown> | null = null;

    // Hoãn sang lượt sau: StrictMode (dev) mount → unmount ngay → mount lại; lần đầu bị hủy trước khi bật camera.
    const timer = window.setTimeout(() => {
      started = scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: (width, height) => {
            const size = Math.max(160, Math.floor(Math.min(width, height) * 0.7));
            return { width: size, height: size };
          },
        },
        (text) => {
          if (!active) return;
          active = false;
          onResultRef.current(text);
        },
        () => {
          // Khung hình chưa có mã QR — bỏ qua
        },
      );

      started
        .then(() => {
          if (active) setCamera("scanning");
        })
        .catch((err: unknown) => {
          if (!active) return;
          setCamera("error");
          setError(cameraErrorMessage(err, window.isSecureContext));
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (!started) {
        element.remove();
        return;
      }
      void started
        .then(() => scanner.stop())
        .catch(() => {
          // Camera chưa bật được / đã tắt — không cần làm gì
        })
        .finally(() => element.remove());
    };
  }, []);

  async function onPickImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const element = document.createElement("div");
    element.id = `qr-file-${++readerSeq}`;
    element.hidden = true;
    document.body.appendChild(element);
    setScanningFile(true);
    setError(null);
    try {
      const text = await new Html5Qrcode(element.id, false).scanFile(file, false);
      onResultRef.current(text);
    } catch {
      setError("Không tìm thấy mã QR trong ảnh. Hãy chọn ảnh rõ nét, chụp thẳng mã QR.");
    } finally {
      element.remove();
      setScanningFile(false);
    }
  }

  return (
    <div className="qr-scanner">
      <div ref={hostRef} className="qr-viewport" aria-label="Khung camera quét mã QR" />
      <p className="small muted" aria-live="polite">
        {camera === "starting" && "Đang bật camera… (trình duyệt có thể hỏi quyền dùng camera)"}
        {camera === "scanning" && hint}
      </p>
      {error && <p className="notice warn">{error}</p>}
      <div className="actions">
        <label className="btn btn-outline">
          {scanningFile ? "Đang đọc ảnh…" : "Chọn ảnh mã QR"}
          <input type="file" accept="image/*" hidden disabled={scanningFile} onChange={(e) => void onPickImage(e)} />
        </label>
        <button type="button" className="btn btn-outline" onClick={onCancel}>
          Đóng camera
        </button>
      </div>
    </div>
  );
}
