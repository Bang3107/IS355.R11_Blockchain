import { useState, type FormEvent } from "react";

import {
  checkPersonalData,
  isValidSalt,
  parseGpaInput,
  type PersonalDataResult,
  type PersonalFieldResult,
} from "../lib/crypto";

/*
 * Đối chiếu CCCD / GPA ứng viên khai với hash on-chain — Tiêu chí 2 + 3 · Phụ trách: Bảo
 * Gắn vào Verifier sau khi verifyCredential() tìm thấy chứng chỉ:
 *
 *   <PersonalDataCheck salt={context.salt} citizenIdHash={credential.citizenIdHash} gpaHash={credential.gpaHash} />
 *
 * Salt lấy từ fragment #s= của link chia sẻ (hoặc ứng viên gửi riêng → dán vào ô salt).
 * Băm trên trình duyệt rồi so với hash on-chain: CCCD/GPA nhập vào KHÔNG gửi lên server, không lưu lại.
 */

interface Props {
  /** Salt từ link chia sẻ (#s=…); null → hiện ô để dán salt ứng viên gửi riêng */
  salt: string | null;
  citizenIdHash: string;
  gpaHash: string;
}

const ZERO_HASH = /^0x0{64}$/;

const RESULT_BADGE: Record<PersonalFieldResult, { className: string; text: string }> = {
  match: { className: "badge ok", text: "Khớp" },
  mismatch: { className: "badge error", text: "Không khớp" },
  "not-applicable": { className: "badge warn", text: "Chứng chỉ không lưu trường này" },
};

export default function PersonalDataCheck({ salt, citizenIdHash, gpaHash }: Props) {
  const [manualSalt, setManualSalt] = useState("");
  const [citizenId, setCitizenId] = useState("");
  const [gpa, setGpa] = useState("");
  const [scale, setScale] = useState<4 | 10>(4);
  const [result, setResult] = useState<PersonalDataResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasGpa = !ZERO_HASH.test(gpaHash);
  const effectiveSalt = salt ?? (manualSalt.trim() || null);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setResult(null);
    setError(null);

    if (!effectiveSalt || !isValidSalt(effectiveSalt)) {
      setError("Salt không hợp lệ — phải là chuỗi 0x + 64 ký tự hex trong link/gói bí mật ứng viên gửi.");
      return;
    }
    const gpaValue = hasGpa && gpa.trim() ? parseGpaInput(gpa) : null;
    if (hasGpa && gpa.trim() && gpaValue === null) {
      setError("GPA phải là số, VD 3.45 hoặc 8,5.");
      return;
    }
    if (!citizenId.trim() && gpaValue === null) {
      setError("Nhập ít nhất CCCD hoặc GPA ứng viên khai để đối chiếu.");
      return;
    }

    try {
      setResult(
        checkPersonalData(
          effectiveSalt,
          { citizenIdHash, gpaHash },
          { citizenId, gpa: gpaValue === null ? null : { value: gpaValue, scale } },
        ),
      );
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <section className="card">
      <h3>Đối chiếu CCCD / GPA ứng viên khai</h3>
      <p className="small muted">
        Blockchain chỉ lưu hash có salt của CCCD/GPA. Nhập thông tin ứng viên khai trong hồ sơ để kiểm tra có khớp
        không — dữ liệu chỉ được băm ngay trên trình duyệt này, không gửi đi đâu và không được lưu lại.
      </p>

      <form onSubmit={onSubmit} noValidate autoComplete="off">
        {salt ? (
          <p className="notice ok">Đã có salt từ link chia sẻ của ứng viên.</p>
        ) : (
          <>
            <p className="notice warn">
              Link không kèm salt (phần <code>#s=…</code>). Ứng viên chỉ gửi salt khi muốn cho phép đối chiếu CCCD/GPA —
              nếu ứng viên gửi riêng, hãy dán vào ô dưới.
            </p>
            <label htmlFor="pdc-salt" className="field-label">
              Salt (0x…)
            </label>
            <input
              id="pdc-salt"
              className="input"
              value={manualSalt}
              onChange={(e) => setManualSalt(e.target.value)}
              placeholder="0x…"
              spellCheck={false}
            />
          </>
        )}

        <label htmlFor="pdc-cccd" className="field-label">
          Số CCCD ứng viên khai
        </label>
        <input
          id="pdc-cccd"
          className="input"
          inputMode="numeric"
          value={citizenId}
          onChange={(e) => setCitizenId(e.target.value)}
          placeholder="12 chữ số"
        />

        {hasGpa ? (
          <>
            <label htmlFor="pdc-gpa" className="field-label">
              GPA ứng viên khai
            </label>
            <div className="input-row">
              <input
                id="pdc-gpa"
                className="input"
                inputMode="decimal"
                value={gpa}
                onChange={(e) => setGpa(e.target.value)}
                placeholder="VD 3.45"
              />
              <select
                className="input"
                aria-label="Thang điểm"
                value={scale}
                onChange={(e) => setScale(Number(e.target.value) as 4 | 10)}
              >
                <option value={4}>Thang 4</option>
                <option value={10}>Thang 10</option>
              </select>
            </div>
          </>
        ) : (
          <p className="small muted">Chứng chỉ này không lưu GPA trên blockchain.</p>
        )}

        <div className="actions">
          <button type="submit" className="btn" disabled={!effectiveSalt}>
            Đối chiếu
          </button>
        </div>
      </form>

      {error && <p className="field-error">{error}</p>}
      {result && (
        <dl className="kv">
          {result.cccd && (
            <>
              <dt>CCCD</dt>
              <dd>
                <ResultBadge value={result.cccd} />
              </dd>
            </>
          )}
          {result.gpa && (
            <>
              <dt>GPA</dt>
              <dd>
                <ResultBadge value={result.gpa} />
              </dd>
            </>
          )}
        </dl>
      )}
      {result && Object.values(result).includes("mismatch") && (
        <p className="notice warn">
          Thông tin ứng viên khai không trùng với dữ liệu trường đã ghi khi cấp bằng (hoặc salt không đúng chứng chỉ
          này). Hãy hỏi lại ứng viên trước khi kết luận.
        </p>
      )}
    </section>
  );
}

function ResultBadge({ value }: { value: PersonalFieldResult }) {
  const badge = RESULT_BADGE[value];
  return <span className={badge.className}>{badge.text}</span>;
}
