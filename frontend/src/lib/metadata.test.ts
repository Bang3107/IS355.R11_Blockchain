import { describe, expect, it } from "vitest";

import degreeExample from "../../../shared/examples/metadata.degree.example.json";
import workExample from "../../../shared/examples/metadata.work-experience.example.json";
import { buildCredentialMetadata, type CredentialMetadata, type CredentialMetadataInput } from "./metadata";

/*
 * Kết quả buildCredentialMetadata() phải trùng phần `credential` của ví dụ trong shared/examples
 * (2 file ví dụ này đã được backend validate theo lược đồ — xem backend/tests/test_metadata.py).
 */
function inputFrom(example: { credential: unknown }): CredentialMetadataInput {
  const { schemaVersion, privacy, ...rest } = example.credential as CredentialMetadata["credential"];
  void schemaVersion;
  void privacy;
  return rest;
}

describe("metadata.ts", () => {
  it("dựng metadata bằng tốt nghiệp khớp ví dụ trong shared/examples", () => {
    const meta = buildCredentialMetadata(inputFrom(degreeExample), { externalUrl: degreeExample.external_url });

    expect(meta.credential).toEqual(degreeExample.credential);
    expect(meta.name).toBe(degreeExample.name);
    expect(meta.external_url).toBe(degreeExample.external_url);
    expect(meta.image).toBeUndefined(); // file bằng là PDF → không tự đặt image
    expect(meta.attributes).toEqual(
      expect.arrayContaining([
        { trait_type: "Loại", value: "Bằng tốt nghiệp" },
        { trait_type: "Ngành", value: "Hệ thống thông tin" },
        { trait_type: "Năm tốt nghiệp", value: 2026, display_type: "number" },
      ]),
    );
  });

  it("dựng metadata kinh nghiệm làm việc khớp ví dụ (privacy chỉ có CCCD)", () => {
    const meta = buildCredentialMetadata(inputFrom(workExample));

    expect(meta.credential).toEqual({ ...workExample.credential, expiryDate: null });
    expect(meta.attributes).toContainEqual({ trait_type: "Vị trí", value: "Thực tập sinh Blockchain Developer" });
  });

  it("KHÔNG đưa CCCD, GPA, salt, khóa giải mã vào metadata công khai", () => {
    const leaky = {
      ...inputFrom(degreeExample),
      citizenId: "079205001234",
      gpa: "3.45/4",
      salt: "0x" + "11".repeat(32),
      transcriptKey: "secret-key",
    } as CredentialMetadataInput;

    const json = JSON.stringify(buildCredentialMetadata(leaky));

    for (const secret of ["079205001234", "3.45/4", "11".repeat(32), "secret-key", "citizenId", "transcriptKey"]) {
      expect(json).not.toContain(secret);
    }
  });

  it("file bằng là ảnh → image = ipfs://<CID> để ví hiển thị NFT", () => {
    const input = inputFrom(degreeExample);
    const meta = buildCredentialMetadata({ ...input, document: { ...input.document, mimeType: "image/png" } });

    expect(meta.image).toBe(`ipfs://${input.document.cid}`);
  });

  it("báo lỗi khi thiếu program (Degree) hoặc employment (WorkExperience)", () => {
    const degree = inputFrom(degreeExample);
    const work = inputFrom(workExample);

    expect(() => buildCredentialMetadata({ ...degree, program: undefined })).toThrow();
    expect(() => buildCredentialMetadata({ ...work, employment: undefined })).toThrow();
  });
});
