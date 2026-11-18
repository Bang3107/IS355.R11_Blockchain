import { getAddress, isAddress, type Eip1193Provider } from "ethers";

import { CHAIN, DEPLOYMENT, type DeploymentInfo } from "../config";
import { getSbt } from "./contracts";

/*
 * Hỗ trợ Soulbound Token (ERC-721 + ERC-5192) — Tiêu chí 4 · Phụ trách: Vũ
 *  1. Kiểm tra quyền sở hữu SBT (checkOwnership + locked) trên Verifier Tool.
 *  2. Cung cấp thông tin & thao tác "Thêm NFT vào MetaMask" trên User Portfolio.
 */

export interface SbtContractReader {
  checkOwnership(holder: string, tokenId: bigint): Promise<boolean>;
  locked(tokenId: bigint): Promise<boolean>;
  ownerOf(tokenId: bigint): Promise<string>;
}

export interface SbtOwnershipResult {
  holder: string;
  tokenId: string;
  owns: boolean;
  locked: boolean;
  ownerAddress: string | null;
}

export interface SbtImportInfo {
  contractAddress: string | null;
  tokenId: string;
  tokenStandard: string;
  chainId: number;
  chainName: string;
  explorerTokenUrl: string | null;
}

/**
 * Kiểm tra ví `holder` có đang nắm giữ SBT `tokenId` và xác nhận trạng thái khóa ERC-5192.
 * Dùng RPC chỉ-đọc (getSbt()) — nhà tuyển dụng không cần kết nối ví.
 */
export async function verifySbtOwnership(
  holder: string,
  tokenId: bigint | number | string,
  sbtContract: SbtContractReader = getSbt() as unknown as SbtContractReader,
): Promise<SbtOwnershipResult> {
  const trimmed = holder.trim();
  if (!isAddress(trimmed)) {
    throw new Error("Địa chỉ ví ứng viên không hợp lệ");
  }

  let tid: bigint;
  try {
    tid = BigInt(tokenId);
  } catch {
    throw new Error("Token ID không hợp lệ");
  }
  if (tid < 1n) {
    throw new Error("Token ID phải lớn hơn 0");
  }

  const checksumHolder = getAddress(trimmed);
  const [owns, locked, ownerRaw] = await Promise.all([
    sbtContract.checkOwnership(checksumHolder, tid),
    sbtContract.locked(tid).catch(() => false),
    sbtContract.ownerOf(tid).catch(() => null),
  ]);

  return {
    holder: checksumHolder,
    tokenId: tid.toString(),
    owns: Boolean(owns),
    locked: Boolean(locked),
    ownerAddress: ownerRaw ? getAddress(String(ownerRaw)) : null,
  };
}

/** Thông tin để người học nhập SBT vào tab NFT trên MetaMask. */
export function buildSbtImportInfo(
  tokenId: bigint | number | string,
  deployment: DeploymentInfo | null = DEPLOYMENT,
): SbtImportInfo {
  const tid = BigInt(tokenId).toString();
  const contractAddress = deployment?.CredentialSBT ?? null;
  const explorerTokenUrl =
    contractAddress && CHAIN.explorerUrl ? `${CHAIN.explorerUrl}/nft/${contractAddress}/${tid}` : null;

  return {
    contractAddress,
    tokenId: tid,
    tokenStandard: "ERC-721 (Soulbound ERC-5192)",
    chainId: CHAIN.chainId,
    chainName: CHAIN.name,
    explorerTokenUrl,
  };
}

/**
 * Gửi yêu cầu wallet_watchAsset (EIP-747 ERC-721) để thêm SBT vào MetaMask.
 * Nếu phiên bản ví hoặc mạng local không hỗ trợ thêm tự động, ném lỗi tiếng Việt hướng dẫn nhập tay.
 */
export async function watchSbtInMetaMask(
  tokenId: bigint | number | string,
  deployment: DeploymentInfo | null = DEPLOYMENT,
  ethereum: Eip1193Provider | undefined = typeof window !== "undefined" ? window.ethereum : undefined,
): Promise<boolean> {
  if (!deployment?.CredentialSBT) {
    throw new Error(`Chưa có địa chỉ CredentialSBT cho mạng ${CHAIN.name} (chainId ${CHAIN.chainId})`);
  }
  if (!ethereum) {
    throw new Error("Không tìm thấy tiện ích MetaMask trên trình duyệt");
  }

  try {
    const added = await ethereum.request({
      method: "wallet_watchAsset",
      params: {
        type: "ERC721",
        options: {
          address: deployment.CredentialSBT,
          tokenId: BigInt(tokenId).toString(),
        },
      } as unknown as unknown[],
    });
    return Boolean(added);
  } catch (err) {
    const code = (err as { code?: number } | null)?.code;
    if (code === 4001) {
      throw new Error("Bạn đã hủy yêu cầu thêm NFT trên MetaMask");
    }
    throw new Error(
      "MetaMask chưa hỗ trợ thêm tự động trên mạng này — hãy dùng 2 thông số bên dưới để thêm thủ công.",
    );
  }
}
