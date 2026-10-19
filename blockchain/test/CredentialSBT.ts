import type { NetworkConnection } from "hardhat/types/network";

import { expect } from "chai";
import { network } from "hardhat";

import { buildIssueRequest, deployVeriCredFixture, SAMPLE } from "./helpers.js";

const { ethers, networkHelpers } = await network.create();
const { loadFixture } = networkHelpers;

// interfaceId theo ERC-165
const INTERFACE_ID = {
  ERC165: "0x01ffc9a7",
  ERC721: "0x80ac58cd",
  ERC721Metadata: "0x5b5e139f",
  ERC4906: "0x49064906",
  ERC5192: "0xb45a3c0e",
  AccessControl: "0x7965db0b",
};

/** SBT độc lập: admin được cấp MINTER_ROLE để test trực tiếp mintCredential(). */
async function deploySbtFixture({ ethers }: NetworkConnection) {
  const [admin, student, other] = await ethers.getSigners();
  const sbt = await ethers.deployContract("CredentialSBT", [admin.address]);
  await sbt.grantRole(await sbt.MINTER_ROLE(), admin.address);
  return { sbt, admin, student, other };
}

/** SBT đã có token #1 thuộc về student. */
async function deployMintedFixture(connection: NetworkConnection) {
  const ctx = await deploySbtFixture(connection);
  await ctx.sbt.mintCredential(ctx.student.address, 1n, SAMPLE.metadataCID);
  return ctx;
}

describe("CredentialSBT (Soulbound Token)", function () {
  it("có metadata ERC-721 và khai báo hỗ trợ ERC-721 / ERC-5192 / AccessControl", async function () {
    const { sbt } = await loadFixture(deploySbtFixture);

    expect(await sbt.name()).to.equal("VeriCred Credential");
    expect(await sbt.symbol()).to.equal("VCRED");
    for (const id of Object.values(INTERFACE_ID)) {
      expect(await sbt.supportsInterface(id)).to.equal(true, `phải hỗ trợ ${id}`);
    }
    expect(await sbt.supportsInterface("0xffffffff")).to.equal(false);
  });

  describe("mintCredential()", function () {
    it("chỉ ví có MINTER_ROLE được mint", async function () {
      const { sbt, student, other } = await loadFixture(deploySbtFixture);

      await expect(sbt.connect(other).mintCredential(student.address, 1n, SAMPLE.metadataCID))
        .to.be.revertedWithCustomError(sbt, "AccessControlUnauthorizedAccount")
        .withArgs(other.address, await sbt.MINTER_ROLE());
    });

    it("mint → đúng chủ sở hữu, tokenURI ipfs://, phát Transfer + Locked", async function () {
      const { sbt, student } = await loadFixture(deploySbtFixture);

      await expect(sbt.mintCredential(student.address, 7n, SAMPLE.metadataCID))
        .to.emit(sbt, "Transfer")
        .withArgs(ethers.ZeroAddress, student.address, 7n)
        .and.to.emit(sbt, "Locked")
        .withArgs(7n);

      expect(await sbt.ownerOf(7n)).to.equal(student.address);
      expect(await sbt.balanceOf(student.address)).to.equal(1n);
      expect(await sbt.tokenURI(7n)).to.equal(`ipfs://${SAMPLE.metadataCID}`);
      expect(await sbt.locked(7n)).to.equal(true);
    });

    it("từ chối mint vào address(0), CID rỗng và tokenId đã tồn tại", async function () {
      const { sbt, student } = await loadFixture(deployMintedFixture);

      await expect(sbt.mintCredential(ethers.ZeroAddress, 2n, SAMPLE.metadataCID)).to.be.revertedWithCustomError(
        sbt,
        "InvalidRecipient",
      );
      await expect(sbt.mintCredential(student.address, 2n, "")).to.be.revertedWithCustomError(sbt, "EmptyMetadataCID");
      await expect(sbt.mintCredential(student.address, 1n, SAMPLE.metadataCID))
        .to.be.revertedWithCustomError(sbt, "TokenAlreadyMinted")
        .withArgs(1n);
    });
  });

  describe("Soulbound — không thể chuyển nhượng", function () {
    it("transferFrom và safeTransferFrom đều bị chặn, kể cả do chính chủ gọi", async function () {
      const { sbt, student, other } = await loadFixture(deployMintedFixture);
      const asStudent = sbt.connect(student);

      await expect(asStudent.transferFrom(student.address, other.address, 1n))
        .to.be.revertedWithCustomError(sbt, "SoulboundTransferBlocked")
        .withArgs(1n);
      await expect(asStudent["safeTransferFrom(address,address,uint256)"](student.address, other.address, 1n))
        .to.be.revertedWithCustomError(sbt, "SoulboundTransferBlocked")
        .withArgs(1n);
      await expect(
        asStudent["safeTransferFrom(address,address,uint256,bytes)"](student.address, other.address, 1n, "0x"),
      ).to.be.revertedWithCustomError(sbt, "SoulboundTransferBlocked");

      expect(await sbt.ownerOf(1n)).to.equal(student.address);
    });

    it("approve và setApprovalForAll bị chặn", async function () {
      const { sbt, student, other } = await loadFixture(deployMintedFixture);

      await expect(sbt.connect(student).approve(other.address, 1n)).to.be.revertedWithCustomError(
        sbt,
        "SoulboundApprovalBlocked",
      );
      await expect(sbt.connect(student).setApprovalForAll(other.address, true)).to.be.revertedWithCustomError(
        sbt,
        "SoulboundApprovalBlocked",
      );
    });

    it("locked() revert với token không tồn tại (theo chuẩn ERC-5192)", async function () {
      const { sbt } = await loadFixture(deployMintedFixture);

      await expect(sbt.locked(99n)).to.be.revertedWithCustomError(sbt, "ERC721NonexistentToken").withArgs(99n);
    });
  });

  describe("checkOwnership()", function () {
    it("true với chủ sở hữu; false với ví khác, token không tồn tại, address(0)", async function () {
      const { sbt, student, other } = await loadFixture(deployMintedFixture);

      expect(await sbt.checkOwnership(student.address, 1n)).to.equal(true);
      expect(await sbt.checkOwnership(other.address, 1n)).to.equal(false);
      expect(await sbt.checkOwnership(student.address, 99n)).to.equal(false);
      expect(await sbt.checkOwnership(ethers.ZeroAddress, 99n)).to.equal(false);
    });
  });

  describe("Tích hợp với CredentialRegistry", function () {
    it("SBT mint qua issueCredential() thuộc về người học và không chuyển được", async function () {
      const { registry, sbt, uit, student, other } = await loadFixture(deployVeriCredFixture);
      await registry.connect(uit).issueCredential(buildIssueRequest(student.address));

      expect(await sbt.checkOwnership(student.address, 1n)).to.equal(true);
      await expect(sbt.connect(student).transferFrom(student.address, other.address, 1n)).to.be.revertedWithCustomError(
        sbt,
        "SoulboundTransferBlocked",
      );
    });

    it("chỉ Registry (MINTER_ROLE) mint được — issuer không thể gọi thẳng SBT để mint ngoài sổ", async function () {
      const { sbt, uit, student } = await loadFixture(deployVeriCredFixture);

      await expect(
        sbt.connect(uit).mintCredential(student.address, 1n, SAMPLE.metadataCID),
      ).to.be.revertedWithCustomError(sbt, "AccessControlUnauthorizedAccount");
    });
  });
});
