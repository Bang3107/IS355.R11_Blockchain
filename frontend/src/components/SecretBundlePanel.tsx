import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";

import { secretBundleFileName, secretBundleJson } from "../lib/issuerPortal";
import type { SecretBundle } from "../lib/share";

/**
 * “Gói bí mật” sau khi phát hành (Issuer Portal): salt dùng để băm CCCD/GPA + khóa giải mã bảng điểm.
 * Gói chỉ có trên trình duyệt của đơn vị phát hành (không lên blockchain, không lên IPFS) → giao cho người nhận
 * bằng mã QR hoặc file JSON; người nhận nhập lại ở trang Portfolio.
 */
export default function SecretBundlePanel({
  secret,
  holderName,
  onSaved,
}: {
  secret: SecretBundle;
  holderName: string;
  /** Gọi khi đã tải file hoặc sao chép thành công */
  onSaved?: () => void;
}) {
  const [copied, setCopied] = useState<"ok" | "error" | null>(null);
  const json = secretBundleJson(secret);

  function download() {
    const url = URL.createObjectURL(new Blob([secretBundleJson(secret, true)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = secretBundleFileName(secret.credentialNo);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onSaved?.();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(json);
      setCopied("ok");
      onSaved?.();
    } catch {
      setCopied("error");
    }
  }

  return (
    <section className="secret-bundle" aria-labelledby="secret-bundle-title">
      <h4 id="secret-bundle-title">Gói bí mật cho {holderName}</h4>
      <p className="small">
        Chỉ hiển thị <strong>một lần</strong> tại đây, VeriCred không lưu ở nơi nào khác. Hãy cho người nhận quét mã QR
        hoặc gửi file JSON qua kênh riêng. Thiếu gói này thì không đối chiếu được CCCD/GPA và không mở được bảng điểm.
      </p>
      <div className="secret-bundle-body">
        <div className="secret-qr">
          <QRCodeSVG value={json} size={200} marginSize={2} title={`Gói bí mật ${secret.credentialNo}`} />
        </div>
        <div className="secret-bundle-info">
          <dl className="kv small">
            <dt>Số hiệu</dt>
            <dd>
              <code>{secret.credentialNo}</code>
            </dd>
            <dt>Salt (CCCD/GPA)</dt>
            <dd>
              <code>{secret.salt}</code>
            </dd>
            <dt>Khóa bảng điểm</dt>
            <dd>{secret.transcriptKey ? <code>{secret.transcriptKey}</code> : <span className="muted">Không kèm bảng điểm</span>}</dd>
          </dl>
          <div className="actions">
            <button type="button" className="btn" onClick={download}>
              Tải file JSON
            </button>
            <button type="button" className="btn btn-outline" onClick={() => void copy()}>
              Sao chép
            </button>
            <span className="small muted" role="status">
              {copied === "ok" && "Đã sao chép vào clipboard"}
              {copied === "error" && "Trình duyệt không cho sao chép, hãy tải file JSON"}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
