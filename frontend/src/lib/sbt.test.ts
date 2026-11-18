import type { Eip1193Provider } from "ethers";
import { describe, expect, it, vi } from "vitest";

import type { DeploymentInfo } from "../config";
import { buildSbtImportInfo, verifySbtOwnership, watchSbtInMetaMask, type SbtContractReader } from "./sbt";

const HOLDER = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";
const OTHER = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const DEPLOYMENT_SAMPLE: DeploymentInfo = {
  network: "localhost",
  startBlock: 1,
  CredentialRegistry: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
  CredentialSBT: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
};

function fakeSbt(owner = HOLDER): SbtContractReader {
  return {
    checkOwnership: vi.fn(async (holder: string, tokenId: bigint) => holder === owner && tokenId === 1n),
    locked: vi.fn(async (tokenId: bigint) => {
      if (tokenId !== 1n) throw new Error("ERC721NonexistentToken");
      return true;
    }),
    ownerOf: vi.fn(async (tokenId: bigint) => {
      if (tokenId !== 1n) throw new Error("ERC721NonexistentToken");
      return owner;
    }),
  };
}

describe("sbt.ts (TC4)", () => {
  it("verifySbtOwnership trả owns=true và locked=true cho đúng chủ sở hữu", async () => {
    const res = await verifySbtOwnership(HOLDER.toLowerCase(), 1n, fakeSbt());

    expect(res).toEqual({
      holder: HOLDER,
      tokenId: "1",
      owns: true,
      locked: true,
      ownerAddress: HOLDER,
    });
  });

  it("verifySbtOwnership trả owns=false cho ví khác nhưng vẫn chỉ ra ownerAddress", async () => {
    const res = await verifySbtOwnership(OTHER, 1, fakeSbt());

    expect(res.owns).toBe(false);
    expect(res.locked).toBe(true);
    expect(res.ownerAddress).toBe(HOLDER);
  });

  it("verifySbtOwnership từ chối địa chỉ không hợp lệ và tokenId <= 0", async () => {
    await expect(verifySbtOwnership("not-an-address", 1n, fakeSbt())).rejects.toThrow("không hợp lệ");
    await expect(verifySbtOwnership(HOLDER, 0n, fakeSbt())).rejects.toThrow("lớn hơn 0");
  });

  it("buildSbtImportInfo trả về địa chỉ SBT và tokenId", () => {
    const info = buildSbtImportInfo(7n, DEPLOYMENT_SAMPLE);
    expect(info.contractAddress).toBe(DEPLOYMENT_SAMPLE.CredentialSBT);
    expect(info.tokenId).toBe("7");
    expect(info.tokenStandard).toContain("ERC-5192");
  });

  it("watchSbtInMetaMask gọi wallet_watchAsset với type ERC721", async () => {
    const request = vi.fn(async () => true);
    const provider = { request } as unknown as Eip1193Provider;

    const added = await watchSbtInMetaMask(1n, DEPLOYMENT_SAMPLE, provider);
    expect(added).toBe(true);
    expect(request).toHaveBeenCalledWith({
      method: "wallet_watchAsset",
      params: {
        type: "ERC721",
        options: {
          address: DEPLOYMENT_SAMPLE.CredentialSBT,
          tokenId: "1",
        },
      },
    });
  });

  it("watchSbtInMetaMask xử lý lỗi thiếu ví hoặc người dùng từ chối", async () => {
    await expect(watchSbtInMetaMask(1n, DEPLOYMENT_SAMPLE, undefined)).rejects.toThrow("MetaMask");

    const rejected = { request: vi.fn(async () => { throw { code: 4001 }; }) } as unknown as Eip1193Provider;
    await expect(watchSbtInMetaMask(1n, DEPLOYMENT_SAMPLE, rejected)).rejects.toThrow("đã hủy");
  });
});
