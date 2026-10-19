import type { NetworkConnection } from "hardhat/types/network";

import { expect } from "chai";
import { network } from "hardhat";

import {
  buildIssueRequest,
  CredentialStatus,
  CredentialType,
  deployVeriCredFixture,
  EMPTY_HASH,
  IssuerType,
  personalDataHash,
  SAMPLE,
} from "./helpers.js";

const { ethers, networkHelpers } = await network.create();
const { loadFixture, time } = networkHelpers;

/** Fixture: hệ thống đã có 1 bằng tốt nghiệp (credentialId = 1) do UIT cấp cho student. */
async function deployWithDegreeFixture(connection: NetworkConnection) {
  const ctx = await deployVeriCredFixture(connection);
  const req = buildIssueRequest(ctx.student.address);
  await ctx.registry.connect(ctx.uit).issueCredential(req);
  return { ...ctx, req, credentialId: 1n };
}

describe("CredentialRegistry", function () {
  const deployFixture = deployVeriCredFixture;

  it("constructor từ chối địa chỉ admin hoặc SBT bằng 0", async function () {
    const { registry, sbt, admin } = await loadFixture(deployFixture);
    const factory = await ethers.getContractFactory("CredentialRegistry");

    await expect(factory.deploy(ethers.ZeroAddress, await sbt.getAddress())).to.be.revertedWithCustomError(
      registry,
      "InvalidAddress",
    );
    await expect(factory.deploy(admin.address, ethers.ZeroAddress)).to.be.revertedWithCustomError(
      registry,
      "InvalidAddress",
    );
  });

  // ───────────────────────── Ràng buộc 1: Phân quyền ─────────────────────────
  describe("Quản lý issuer (Access Control)", function () {
    it("admin thêm issuer → isTrustedIssuer = true và phát IssuerAdded", async function () {
      const { registry, other } = await loadFixture(deployFixture);

      await expect(registry.addIssuer(other.address, "Trường ĐH X", IssuerType.Education, "https://x.edu.vn"))
        .to.emit(registry, "IssuerAdded")
        .withArgs(other.address, "Trường ĐH X", IssuerType.Education);

      expect(await registry.isTrustedIssuer(other.address)).to.equal(true);
      expect(await registry.hasRole(await registry.ISSUER_ROLE(), other.address)).to.equal(true);

      const issuer = await registry.getIssuer(other.address);
      expect(issuer.name).to.equal("Trường ĐH X");
      expect(issuer.issuerType).to.equal(IssuerType.Education);
      expect(issuer.active).to.equal(true);
      expect(await registry.getIssuerAccounts()).to.include(other.address);
    });

    it("ví không phải admin không thể thêm hoặc gỡ issuer", async function () {
      const { registry, uit, other } = await loadFixture(deployFixture);

      await expect(registry.connect(other).addIssuer(other.address, "Giả mạo", IssuerType.Education, ""))
        .to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount")
        .withArgs(other.address, EMPTY_HASH);
      await expect(registry.connect(uit).removeIssuer(uit.address)).to.be.revertedWithCustomError(
        registry,
        "AccessControlUnauthorizedAccount",
      );
    });

    it("không thêm trùng issuer đang active; từ chối địa chỉ 0 và tên rỗng", async function () {
      const { registry, uit, other } = await loadFixture(deployFixture);

      await expect(registry.addIssuer(uit.address, "UIT", IssuerType.Education, ""))
        .to.be.revertedWithCustomError(registry, "IssuerAlreadyActive")
        .withArgs(uit.address);
      await expect(
        registry.addIssuer(ethers.ZeroAddress, "X", IssuerType.Education, ""),
      ).to.be.revertedWithCustomError(registry, "InvalidAddress");
      await expect(registry.addIssuer(other.address, "", IssuerType.Education, ""))
        .to.be.revertedWithCustomError(registry, "MissingField")
        .withArgs("name");
    });

    it("gỡ issuer → mất quyền; kích hoạt lại không bị trùng trong danh sách", async function () {
      const { registry, uit } = await loadFixture(deployFixture);

      await expect(registry.removeIssuer(uit.address)).to.emit(registry, "IssuerRemoved").withArgs(uit.address);
      expect(await registry.isTrustedIssuer(uit.address)).to.equal(false);
      expect(await registry.hasRole(await registry.ISSUER_ROLE(), uit.address)).to.equal(false);
      await expect(registry.removeIssuer(uit.address))
        .to.be.revertedWithCustomError(registry, "IssuerNotActive")
        .withArgs(uit.address);

      await registry.addIssuer(uit.address, "UIT (kích hoạt lại)", IssuerType.Education, "");
      expect(await registry.isTrustedIssuer(uit.address)).to.equal(true);
      const accounts = await registry.getIssuerAccounts();
      expect(accounts.filter((a: string) => a === uit.address)).to.have.length(1);
    });
  });

  // ───────────────────────── issueCredential ─────────────────────────
  describe("issueCredential()", function () {
    it("issuer tin cậy phát hành → lưu dữ liệu, phát sự kiện và mint SBT vào ví người học", async function () {
      const { registry, sbt, uit, student } = await loadFixture(deployFixture);
      const req = buildIssueRequest(student.address);

      await expect(registry.connect(uit).issueCredential(req))
        .to.emit(registry, "CredentialIssued")
        .withArgs(1n, uit.address, student.address, req.credentialNo, CredentialType.Degree)
        .and.to.emit(sbt, "Transfer")
        .withArgs(ethers.ZeroAddress, student.address, 1n)
        .and.to.emit(sbt, "Locked")
        .withArgs(1n);

      const c = await registry.getCredential(1n);
      expect(c.id).to.equal(1n);
      expect(c.credentialNo).to.equal(req.credentialNo);
      expect(c.title).to.equal(req.title);
      expect(c.credentialType).to.equal(CredentialType.Degree);
      expect(c.issuer).to.equal(uit.address);
      expect(c.holder).to.equal(student.address);
      expect(c.issuedAt).to.equal(BigInt(await time.latest()));
      expect(c.citizenIdHash).to.equal(req.citizenIdHash);
      expect(c.gpaHash).to.equal(req.gpaHash);
      expect(c.documentHash).to.equal(req.documentHash);
      expect(c.documentCID).to.equal(req.documentCID);
      expect(c.transcriptCID).to.equal(req.transcriptCID);
      expect(c.metadataCID).to.equal(req.metadataCID);
      expect(c.revoked).to.equal(false);

      expect(await registry.totalCredentials()).to.equal(1n);
      expect(await sbt.ownerOf(1n)).to.equal(student.address);
      expect(await sbt.tokenURI(1n)).to.equal(`ipfs://${req.metadataCID}`);
    });

    it("ví chưa được định danh là trường/doanh nghiệp không thể phát hành", async function () {
      const { registry, student, other } = await loadFixture(deployFixture);

      await expect(registry.connect(other).issueCredential(buildIssueRequest(student.address)))
        .to.be.revertedWithCustomError(registry, "NotTrustedIssuer")
        .withArgs(other.address);
    });

    it("issuer đã bị gỡ không thể phát hành", async function () {
      const { registry, uit, student } = await loadFixture(deployFixture);
      await registry.removeIssuer(uit.address);

      await expect(registry.connect(uit).issueCredential(buildIssueRequest(student.address)))
        .to.be.revertedWithCustomError(registry, "NotTrustedIssuer")
        .withArgs(uit.address);
    });

    // ───────── Ràng buộc 2: Tính duy nhất ─────────
    it("mỗi số hiệu chỉ đăng ký 1 lần trên toàn hệ thống (kể cả khác issuer)", async function () {
      const { registry, uit, company, student, other } = await loadFixture(deployWithDegreeFixture);
      expect(await registry.isCredentialNoUsed(SAMPLE.credentialNo)).to.equal(true);

      await expect(registry.connect(uit).issueCredential(buildIssueRequest(other.address)))
        .to.be.revertedWithCustomError(registry, "CredentialNoAlreadyUsed")
        .withArgs(SAMPLE.credentialNo);

      const sameNoFromCompany = buildIssueRequest(student.address, { credentialType: CredentialType.Certificate });
      await expect(registry.connect(company).issueCredential(sameNoFromCompany))
        .to.be.revertedWithCustomError(registry, "CredentialNoAlreadyUsed")
        .withArgs(SAMPLE.credentialNo);
    });

    it("trường học không cấp xác nhận kinh nghiệm; doanh nghiệp không cấp bằng tốt nghiệp", async function () {
      const { registry, uit, company, student } = await loadFixture(deployFixture);

      const workExp = buildIssueRequest(student.address, {
        credentialNo: "UIT-WORK-001",
        credentialType: CredentialType.WorkExperience,
      });
      await expect(registry.connect(uit).issueCredential(workExp))
        .to.be.revertedWithCustomError(registry, "CredentialTypeNotAllowed")
        .withArgs(IssuerType.Education, CredentialType.WorkExperience);

      const degree = buildIssueRequest(student.address, { credentialNo: "ABC-DEGREE-001" });
      await expect(registry.connect(company).issueCredential(degree))
        .to.be.revertedWithCustomError(registry, "CredentialTypeNotAllowed")
        .withArgs(IssuerType.Enterprise, CredentialType.Degree);

      await expect(registry.connect(company).issueCredential({ ...workExp, credentialNo: "ABC-WORK-001" })).to.emit(
        registry,
        "CredentialIssued",
      );
    });

    it("cả trường học và doanh nghiệp đều cấp được Certificate", async function () {
      const { registry, uit, company, student } = await loadFixture(deployFixture);

      for (const [issuer, no] of [
        [uit, "UIT-CERT-001"],
        [company, "ABC-CERT-001"],
      ] as const) {
        const req = buildIssueRequest(student.address, { credentialNo: no, credentialType: CredentialType.Certificate });
        await expect(registry.connect(issuer).issueCredential(req)).to.emit(registry, "CredentialIssued");
      }
      expect(await registry.getCredentialsByHolder(student.address)).to.deep.equal([1n, 2n]);
    });

    it("từ chối dữ liệu thiếu hoặc không hợp lệ", async function () {
      const { registry, uit, student } = await loadFixture(deployFixture);
      const issue = (overrides: Parameters<typeof buildIssueRequest>[1]) =>
        registry.connect(uit).issueCredential(buildIssueRequest(student.address, overrides));

      await expect(issue({ holder: ethers.ZeroAddress })).to.be.revertedWithCustomError(registry, "InvalidAddress");

      const missing: Array<[string, Parameters<typeof buildIssueRequest>[1]]> = [
        ["credentialNo", { credentialNo: "" }],
        ["title", { title: "" }],
        ["citizenIdHash", { citizenIdHash: EMPTY_HASH }],
        ["documentHash", { documentHash: EMPTY_HASH }],
        ["documentCID", { documentCID: "" }],
        ["metadataCID", { metadataCID: "" }],
      ];
      for (const [field, overrides] of missing) {
        await expect(issue(overrides)).to.be.revertedWithCustomError(registry, "MissingField").withArgs(field);
      }

      // gpaHash và transcriptCID là tùy chọn (VD: xác nhận kinh nghiệm làm việc không có GPA/bảng điểm)
      await expect(issue({ gpaHash: EMPTY_HASH, transcriptCID: "" })).to.emit(registry, "CredentialIssued");
    });

    it("từ chối ngày hết hạn không nằm trong tương lai", async function () {
      const { registry, uit, student } = await loadFixture(deployFixture);
      const past = BigInt(await time.latest());

      await expect(registry.connect(uit).issueCredential(buildIssueRequest(student.address, { expiresAt: past })))
        .to.be.revertedWithCustomError(registry, "InvalidExpiry")
        .withArgs(past);
    });
  });

  // ───────────────────────── revokeCredential ─────────────────────────
  describe("revokeCredential()", function () {
    it("issuer thu hồi → verifyCredential trả về Revoked kèm lý do; SBT vẫn được giữ làm lịch sử", async function () {
      const { registry, sbt, uit, student, credentialId } = await loadFixture(deployWithDegreeFixture);

      await expect(registry.connect(uit).revokeCredential(credentialId, "Sai thông tin ngành học"))
        .to.emit(registry, "CredentialRevoked")
        .withArgs(credentialId, uit.address, "Sai thông tin ngành học");

      const [isValid, status, c] = await registry.verifyCredential(SAMPLE.credentialNo);
      expect(isValid).to.equal(false);
      expect(status).to.equal(CredentialStatus.Revoked);
      expect(c.revoked).to.equal(true);
      expect(c.revokedAt).to.equal(BigInt(await time.latest()));
      expect(c.revocationReason).to.equal("Sai thông tin ngành học");
      expect(await registry.getCredentialStatus(credentialId)).to.equal(CredentialStatus.Revoked);
      expect(await sbt.checkOwnership(student.address, credentialId)).to.equal(true);
    });

    it("chỉ issuer đã phát hành mới được thu hồi (issuer khác, admin, người học đều bị chặn)", async function () {
      const { registry, admin, company, student, credentialId } = await loadFixture(deployWithDegreeFixture);

      for (const caller of [company, admin, student]) {
        await expect(registry.connect(caller).revokeCredential(credentialId, "x"))
          .to.be.revertedWithCustomError(registry, "NotCredentialIssuer")
          .withArgs(credentialId, caller.address);
      }
    });

    it("không thu hồi 2 lần, không thu hồi chứng chỉ không tồn tại, bắt buộc có lý do", async function () {
      const { registry, uit, credentialId } = await loadFixture(deployWithDegreeFixture);

      await expect(registry.connect(uit).revokeCredential(credentialId, ""))
        .to.be.revertedWithCustomError(registry, "MissingField")
        .withArgs("reason");
      await expect(registry.connect(uit).revokeCredential(99n, "x"))
        .to.be.revertedWithCustomError(registry, "CredentialNotFound")
        .withArgs(99n);

      await registry.connect(uit).revokeCredential(credentialId, "Vi phạm quy chế");
      await expect(registry.connect(uit).revokeCredential(credentialId, "lần 2"))
        .to.be.revertedWithCustomError(registry, "CredentialAlreadyRevoked")
        .withArgs(credentialId);
    });

    it("issuer đã bị gỡ vẫn thu hồi được chứng chỉ do chính mình cấp", async function () {
      const { registry, uit, credentialId } = await loadFixture(deployWithDegreeFixture);
      await registry.removeIssuer(uit.address);

      await expect(registry.connect(uit).revokeCredential(credentialId, "Đơn vị ngừng hoạt động")).to.emit(
        registry,
        "CredentialRevoked",
      );
    });
  });

  // ───────────────────────── verifyCredential ─────────────────────────
  describe("verifyCredential()", function () {
    it("số hiệu không tồn tại → NotFound", async function () {
      const { registry } = await loadFixture(deployWithDegreeFixture);

      const [isValid, status, c] = await registry.verifyCredential("KHONG-TON-TAI");
      expect(isValid).to.equal(false);
      expect(status).to.equal(CredentialStatus.NotFound);
      expect(c.id).to.equal(0n);
      expect(await registry.getCredentialStatus(99n)).to.equal(CredentialStatus.NotFound);
      await expect(registry.getCredential(99n)).to.be.revertedWithCustomError(registry, "CredentialNotFound");
    });

    it("chứng chỉ hợp lệ → Valid kèm thông tin on-chain (gọi được không cần ví)", async function () {
      const { registry, uit, student } = await loadFixture(deployWithDegreeFixture);

      const [isValid, status, c] = await registry.verifyCredential(SAMPLE.credentialNo);
      expect(isValid).to.equal(true);
      expect(status).to.equal(CredentialStatus.Valid);
      expect(c.issuer).to.equal(uit.address);
      expect(c.holder).to.equal(student.address);
      expect(c.documentCID).to.equal(SAMPLE.documentCID);
      expect(await registry.getCredentialIdByNo(SAMPLE.credentialNo)).to.equal(1n);
    });

    it("chứng chỉ có thời hạn → Expired khi quá hạn", async function () {
      const { registry, company, student } = await loadFixture(deployFixture);
      const expiresAt = BigInt(await time.latest()) + 30n * 24n * 3600n;
      const req = buildIssueRequest(student.address, {
        credentialNo: "ABC-CERT-2026-01",
        credentialType: CredentialType.Certificate,
        expiresAt,
      });
      await registry.connect(company).issueCredential(req);

      expect((await registry.verifyCredential(req.credentialNo))[1]).to.equal(CredentialStatus.Valid);
      await time.increaseTo(expiresAt);
      const [isValid, status] = await registry.verifyCredential(req.credentialNo);
      expect(isValid).to.equal(false);
      expect(status).to.equal(CredentialStatus.Expired);
    });

    it("CCCD/GPA chỉ lưu dạng băm có salt — nhà tuyển dụng đối chiếu được khi có salt", async function () {
      const { registry } = await loadFixture(deployWithDegreeFixture);
      const [, , c] = await registry.verifyCredential(SAMPLE.credentialNo);

      // Test vector cố định — dùng để đối chiếu với frontend (ethers) và backend (Web3.py)
      expect(c.citizenIdHash).to.equal("0x30c29bcb0d91e2372197bc596ba1cb94df6fca8ff39c173ae78d6ff11ab3c789");
      expect(c.gpaHash).to.equal("0x0665cc1dad35a95eb18f81e7bff1af02e032e183a95826755fb85fc5de3d42b9");

      expect(personalDataHash(SAMPLE.salt, "CCCD", SAMPLE.citizenId)).to.equal(c.citizenIdHash);
      expect(personalDataHash(SAMPLE.salt, "CCCD", "079205009999")).to.not.equal(c.citizenIdHash);
      expect(personalDataHash("0x" + "22".repeat(32), "CCCD", SAMPLE.citizenId)).to.not.equal(c.citizenIdHash);
      expect(ethers.keccak256(ethers.toUtf8Bytes(SAMPLE.citizenId))).to.not.equal(c.citizenIdHash);
    });
  });

  // ───────────────────────── Truy vấn ─────────────────────────
  describe("Truy vấn cho User Portfolio / Issuer Portal", function () {
    it("liệt kê chứng chỉ theo người sở hữu và theo issuer", async function () {
      const { registry, uit, company, student, other } = await loadFixture(deployWithDegreeFixture);
      await registry
        .connect(company)
        .issueCredential(
          buildIssueRequest(student.address, { credentialNo: "ABC-WORK-001", credentialType: CredentialType.WorkExperience }),
        );
      await registry.connect(uit).issueCredential(buildIssueRequest(other.address, { credentialNo: "UIT-2026-HTTT-000124" }));

      expect(await registry.getCredentialsByHolder(student.address)).to.deep.equal([1n, 2n]);
      expect(await registry.getCredentialsByHolder(other.address)).to.deep.equal([3n]);
      expect(await registry.getCredentialsByIssuer(uit.address)).to.deep.equal([1n, 3n]);
      expect(await registry.getCredentialsByIssuer(company.address)).to.deep.equal([2n]);
      expect(await registry.totalCredentials()).to.equal(3n);
    });
  });
});
