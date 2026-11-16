import { Interface, ZeroHash, id, makeError, type InterfaceAbi } from "ethers";
import { describe, expect, it } from "vitest";

import registryAbi from "../contracts/abi/CredentialRegistry.json";
import sbtAbi from "../contracts/abi/CredentialSBT.json";
import { contractErrorMessage, decodeContractError, parseRevertData } from "./errors";

const registry = new Interface(registryAbi as InterfaceAbi);
const sbt = new Interface(sbtAbi as InterfaceAbi);
const builtin = new Interface(["error Error(string)", "error Panic(uint256)"]);

const UIT = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"; // Hardhat #1 — trường trong seed
const STUDENT = "0x90F79bf6EB2c4f870365E785982E1f101E93b906"; // Hardhat #3

const revertData = (name: string, args: unknown[] = [], iface = registry) => iface.encodeErrorResult(name, args);

describe("parseRevertData", () => {
  it("giải mã custom error của cả CredentialRegistry và CredentialSBT", () => {
    expect(parseRevertData(revertData("IssuerAlreadyActive", [UIT]))).toEqual({ name: "IssuerAlreadyActive", args: [UIT] });
    expect(parseRevertData(revertData("SoulboundTransferBlocked", [5n], sbt))).toEqual({
      name: "SoulboundTransferBlocked",
      args: [5n],
    });
  });

  it("dữ liệu không phải lỗi đã biết → null", () => {
    expect(parseRevertData("0x")).toBeNull();
    expect(parseRevertData("0xdeadbeef")).toBeNull();
    expect(parseRevertData("không phải hex")).toBeNull();
  });
});

describe("decodeContractError — tìm lỗi ở mọi kiểu object lỗi", () => {
  it("ethers đã giải mã sẵn (revert)", () => {
    const err = { code: "CALL_EXCEPTION", revert: { name: "NotTrustedIssuer", signature: "NotTrustedIssuer(address)", args: [STUDENT] } };
    expect(decodeContractError(err)).toEqual({ name: "NotTrustedIssuer", args: [STUDENT] });
  });

  it("MetaMask bọc revert data trong data.data", () => {
    const err = {
      code: -32603,
      message: "Internal JSON-RPC error.",
      data: { code: 3, message: "execution reverted", data: revertData("CredentialNoAlreadyUsed", ["UIT-2026-HTTT-000001"]) },
    };
    expect(decodeContractError(err)).toEqual({ name: "CredentialNoAlreadyUsed", args: ["UIT-2026-HTTT-000001"] });
  });

  it("ethers bọc lỗi MetaMask trong info.error", () => {
    const err = { code: "UNKNOWN_ERROR", info: { error: { code: -32603, data: { data: revertData("IssuerNotActive", [UIT]) } } } };
    expect(decodeContractError(err)?.name).toBe("IssuerNotActive");
  });

  it("Hardhat chỉ ghi tên lỗi / reason string trong message", () => {
    const custom = new Error(`VM Exception while processing transaction: reverted with custom error 'IssuerAlreadyActive("${UIT}")'`);
    expect(decodeContractError(custom)).toEqual({ name: "IssuerAlreadyActive", args: [] });
    const reason = new Error("VM Exception while processing transaction: reverted with reason string 'Đã hết hạn'");
    expect(decodeContractError(reason)).toEqual({ name: "Error", args: ["Đã hết hạn"] });
  });

  it("không nhầm calldata của giao dịch (transaction.data) với dữ liệu lỗi", () => {
    const err = makeError("execution reverted", "CALL_EXCEPTION", {
      action: "estimateGas",
      data: null,
      reason: null,
      transaction: { to: UIT, data: registry.encodeFunctionData("addIssuer", [UIT, "UIT", 0, ""]) },
      invocation: null,
      revert: null,
    });
    expect(decodeContractError(err)).toBeNull();
    expect(contractErrorMessage(err)).toMatch(/không trả về lý do/);
  });
});

describe("contractErrorMessage — custom error → tiếng Việt", () => {
  const msg = (name: string, args: unknown[] = [], iface = registry) =>
    contractErrorMessage({ code: "CALL_EXCEPTION", data: revertData(name, args, iface) });

  it("phân quyền: phân biệt quyền quản trị / issuer / minter", () => {
    expect(msg("AccessControlUnauthorizedAccount", [STUDENT, ZeroHash])).toBe(
      "Ví 0x90F7…b906 không có quyền quản trị hệ thống. Hãy chuyển MetaMask sang ví quản trị (ví đã deploy hợp đồng).",
    );
    expect(msg("AccessControlUnauthorizedAccount", [STUDENT, id("ISSUER_ROLE")])).toMatch(/chưa được định danh là đơn vị phát hành/);
    expect(msg("AccessControlUnauthorizedAccount", [UIT, id("MINTER_ROLE")], sbt)).toMatch(/Chỉ hợp đồng CredentialRegistry/);
  });

  it("lỗi nghiệp vụ của CredentialRegistry", () => {
    expect(msg("IssuerAlreadyActive", [UIT])).toBe("Ví 0x7099…79C8 đã là đơn vị phát hành đang hoạt động.");
    expect(msg("NotTrustedIssuer", [STUDENT])).toMatch(/^Ví 0x90F7…b906 chưa được định danh/);
    expect(msg("MissingField", ["name"])).toBe("Thiếu thông tin bắt buộc: tên đơn vị.");
    expect(msg("CredentialNoAlreadyUsed", ["UIT-2026-HTTT-000001"])).toBe(
      "Số hiệu UIT-2026-HTTT-000001 đã được dùng. Mỗi số hiệu chỉ phát hành được một lần.",
    );
    expect(msg("CredentialTypeNotAllowed", [1, 0])).toBe(
      "Doanh nghiệp không được cấp loại “Bằng tốt nghiệp”. Loại được phép: Chứng chỉ, Xác nhận kinh nghiệm làm việc.",
    );
    expect(msg("InvalidExpiry", [Date.UTC(2026, 0, 1, 1, 0) / 1000])).toBe("Ngày hết hạn phải ở tương lai (đang chọn 01/01/2026 08:00).");
    expect(msg("CredentialNotFound", [7n])).toBe("Không tìm thấy chứng chỉ #7.");
    expect(msg("CredentialAlreadyRevoked", [7n])).toBe("Chứng chỉ #7 đã bị thu hồi trước đó.");
  });

  it("lỗi của CredentialSBT", () => {
    expect(msg("SoulboundTransferBlocked", [1n], sbt)).toMatch(/SBT #1 là Soulbound Token nên không chuyển nhượng được/);
    expect(msg("ERC721NonexistentToken", [9n], sbt)).toBe("Token #9 không tồn tại.");
  });

  it("lỗi chuẩn Error(string) / Panic(uint256)", () => {
    expect(contractErrorMessage({ data: builtin.encodeErrorResult("Error", ["Lý do riêng"]) })).toBe("Lý do riêng");
    expect(contractErrorMessage({ data: builtin.encodeErrorResult("Panic", [0x11]) })).toMatch(/Panic 0x11/);
  });

  it("chỉ có tên lỗi (không có tham số) → câu vẫn đọc được", () => {
    const err = new Error("reverted with custom error 'CredentialNotFound(3)'");
    expect(contractErrorMessage(err)).toBe("Không tìm thấy chứng chỉ.");
  });
});

describe("contractErrorMessage — lỗi ví / mạng", () => {
  it("người dùng từ chối ký", () => {
    expect(contractErrorMessage({ code: "ACTION_REJECTED", info: { error: { code: 4001 } } })).toMatch(/từ chối/);
  });

  it("không đủ ETH trả gas", () => {
    expect(contractErrorMessage({ code: "INSUFFICIENT_FUNDS", message: "insufficient funds for intrinsic transaction cost" })).toMatch(
      /không đủ ETH/,
    );
  });

  it("nonce lệch sau khi khởi động lại node local", () => {
    expect(contractErrorMessage(new Error("Nonce too high. Expected nonce to be 0 but got 4."))).toMatch(/Clear activity tab data/);
  });

  it("hợp đồng chưa deploy ở địa chỉ cấu hình (đọc ra 0x)", () => {
    const err = makeError("could not decode result data", "BAD_DATA", { value: "0x" });
    expect(contractErrorMessage(err)).toMatch(/npm run deploy:local/);
  });

  it("RPC không kết nối được", () => {
    expect(contractErrorMessage(new TypeError("Failed to fetch"))).toMatch(/Không kết nối được mạng blockchain/);
  });

  it("lỗi tiếng Việt có sẵn (VD requireSigner) giữ nguyên; lỗi ethers lạ dùng shortMessage", () => {
    expect(contractErrorMessage(new Error("Chưa kết nối ví — bấm “Kết nối ví”"))).toBe("Chưa kết nối ví — bấm “Kết nối ví”");
    expect(contractErrorMessage({ shortMessage: "missing revert data", message: "missing revert data (action=…, data=…)" })).toBe(
      "missing revert data",
    );
  });
});
