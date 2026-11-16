import { Interface, ZeroHash, id, isError, type InterfaceAbi } from "ethers";

import registryAbi from "../contracts/abi/CredentialRegistry.json";
import sbtAbi from "../contracts/abi/CredentialSBT.json";
import { formatDateTime } from "./format";
import { ALLOWED_CREDENTIAL_TYPES, CREDENTIAL_TYPE_LABEL, ISSUER_TYPE_LABEL, type CredentialType, type IssuerType } from "./types";
import { rpcErrorCode, shortenAddress, walletErrorMessage } from "./wallet";

/*
 * Dịch lỗi khi gọi hợp đồng sang câu tiếng Việt cho người dùng — dùng ở MỌI chỗ gửi giao dịch / gọi view:
 *
 *   try { await registry.addIssuer(...) } catch (err) { setError(contractErrorMessage(err)) }
 *
 * Giải mã custom error của CredentialRegistry + CredentialSBT (kể cả lỗi AccessControl / ERC-721 của
 * OpenZeppelin) theo ABI, bất kể ethers hay MetaMask để dữ liệu revert ở tầng nào của object lỗi.
 */

const INTERFACES = [new Interface(registryAbi as InterfaceAbi), new Interface(sbtAbi as InterfaceAbi)];

const ROLE_ADMIN = ZeroHash; // DEFAULT_ADMIN_ROLE của OpenZeppelin AccessControl
const ROLE_ISSUER = id("ISSUER_ROLE");
const ROLE_MINTER = id("MINTER_ROLE");

/** Tên field trong MissingField(field) → nhãn tiếng Việt */
const FIELD_LABEL: Record<string, string> = {
  name: "tên đơn vị",
  credentialNo: "số hiệu",
  title: "tên văn bằng",
  citizenIdHash: "mã băm CCCD",
  documentHash: "mã băm file bằng",
  documentCID: "CID file bằng",
  metadataCID: "CID metadata",
  reason: "lý do thu hồi",
};

export interface DecodedContractError {
  /** Tên custom error, VD "IssuerAlreadyActive"; "Error" / "Panic" với lỗi chuẩn của Solidity */
  name: string;
  args: unknown[];
}

/** Giải mã dữ liệu revert (0x + selector 4 byte + tham số) theo ABI của 2 hợp đồng. */
export function parseRevertData(data: string): DecodedContractError | null {
  if (!/^0x[0-9a-fA-F]{8}/.test(data)) return null;
  for (const iface of INTERFACES) {
    try {
      const parsed = iface.parseError(data); // gồm cả Error(string) / Panic(uint256) chuẩn
      if (parsed) return { name: parsed.name, args: Array.from(parsed.args) };
    } catch {
      // dữ liệu không khớp interface này → thử interface tiếp theo
    }
  }
  return null;
}

/** Tìm và giải mã custom error trong lỗi ethers / MetaMask / Hardhat. null nếu không phải lỗi revert. */
export function decodeContractError(err: unknown): DecodedContractError | null {
  // 1. ethers đã giải mã sẵn (CALL_EXCEPTION có `revert`)
  const revert = (err as { revert?: { name?: unknown; args?: unknown } } | null)?.revert;
  if (revert && typeof revert.name === "string") {
    return { name: revert.name, args: toArray(revert.args) };
  }

  // 2. Tự tìm chuỗi revert data ở các tầng lồng nhau (MetaMask hay bọc 2–3 lớp)
  for (const data of collectStrings(err, "data")) {
    const decoded = parseRevertData(data);
    if (decoded) return decoded;
  }

  // 3. Hardhat node đôi khi chỉ ghi tên lỗi trong message
  const message = collectStrings(err, "message").join(" ");
  const custom = /custom error '([A-Za-z0-9_]+)\(/.exec(message);
  if (custom) return { name: custom[1], args: [] };
  const reason = /reverted with reason string '([^']*)'/.exec(message);
  if (reason) return { name: "Error", args: [reason[1]] };
  return null;
}

/** Câu tiếng Việt cho một custom error đã giải mã. */
export function describeContractError({ name, args }: DecodedContractError): string {
  const a = (i: number) => args[i];
  // Thiếu tham số (lỗi chỉ nhận ra qua message) → câu vẫn tự nhiên: "Ví này…", "chứng chỉ đã…"
  const addr = (i: number) => (typeof a(i) === "string" ? shortenAddress(a(i) as string) : "này");
  const num = (i: number) => (a(i) == null ? "" : ` #${String(a(i))}`);

  switch (name) {
    // ── Phân quyền (OpenZeppelin AccessControl) ──
    case "AccessControlUnauthorizedAccount": {
      const role = String(a(1) ?? "").toLowerCase();
      if (role === ROLE_ADMIN) {
        return `Ví ${addr(0)} không có quyền quản trị hệ thống. Hãy chuyển MetaMask sang ví quản trị (ví đã deploy hợp đồng).`;
      }
      if (role === ROLE_ISSUER) return `Ví ${addr(0)} chưa được định danh là đơn vị phát hành.`;
      if (role === ROLE_MINTER) return "Chỉ hợp đồng CredentialRegistry mới được mint SBT. Hãy phát hành qua Issuer Portal.";
      return `Ví ${addr(0)} không có quyền thực hiện thao tác này.`;
    }
    case "AccessControlBadConfirmation":
      return "Chỉ chính ví đang giữ quyền mới tự từ bỏ quyền đó được.";

    // ── CredentialRegistry ──
    case "InvalidAddress":
      return "Địa chỉ ví không hợp lệ (không được dùng địa chỉ 0x000…000).";
    case "MissingField":
      return a(0) == null ? "Thiếu thông tin bắt buộc." : `Thiếu thông tin bắt buộc: ${FIELD_LABEL[String(a(0))] ?? String(a(0))}.`;
    case "NotTrustedIssuer":
      return `Ví ${addr(0)} chưa được định danh là đơn vị phát hành hoặc đã bị gỡ quyền. Liên hệ quản trị viên để được thêm vào danh sách.`;
    case "IssuerAlreadyActive":
      return `Ví ${addr(0)} đã là đơn vị phát hành đang hoạt động.`;
    case "IssuerNotActive":
      return `Ví ${addr(0)} không phải đơn vị phát hành đang hoạt động (chưa đăng ký hoặc đã bị gỡ quyền).`;
    case "CredentialNoAlreadyUsed":
      return `Số hiệu ${a(0) == null ? "này" : String(a(0))} đã được dùng. Mỗi số hiệu chỉ phát hành được một lần.`;
    case "CredentialTypeNotAllowed": {
      const issuerType = Number(a(0)) as IssuerType;
      const credentialType = Number(a(1)) as CredentialType;
      const allowed = (ALLOWED_CREDENTIAL_TYPES[issuerType] ?? []).map((t) => CREDENTIAL_TYPE_LABEL[t]).join(", ");
      return `${ISSUER_TYPE_LABEL[issuerType] ?? "Đơn vị này"} không được cấp loại “${CREDENTIAL_TYPE_LABEL[credentialType] ?? "này"}”.${allowed ? ` Loại được phép: ${allowed}.` : ""}`;
    }
    case "InvalidExpiry":
      return a(0) == null
        ? "Ngày hết hạn phải ở tương lai."
        : `Ngày hết hạn phải ở tương lai (đang chọn ${formatDateTime(Number(a(0)))}).`;
    case "CredentialNotFound":
      return `Không tìm thấy chứng chỉ${num(0)}.`;
    case "NotCredentialIssuer":
      return `Chỉ đơn vị đã phát hành chứng chỉ${num(0)} mới được thu hồi chứng chỉ này.`;
    case "CredentialAlreadyRevoked":
      return `Chứng chỉ${num(0)} đã bị thu hồi trước đó.`;

    // ── CredentialSBT ──
    case "SoulboundTransferBlocked":
      return `SBT${num(0)} là Soulbound Token nên không chuyển nhượng được: chứng chỉ gắn vĩnh viễn với ví người học.`;
    case "SoulboundApprovalBlocked":
      return "Soulbound Token không cho phép ủy quyền (approve) cho ví khác.";
    case "TokenAlreadyMinted":
      return `SBT${num(0)} đã được mint trước đó.`;
    case "EmptyMetadataCID":
      return "Thiếu CID metadata nên không mint được SBT.";
    case "InvalidRecipient":
      return "Ví người nhận SBT không hợp lệ.";
    case "ERC721NonexistentToken":
      return `Token${num(0)} không tồn tại.`;

    // ── Lỗi chuẩn của Solidity ──
    case "Error":
      return String(a(0) ?? "") || "Hợp đồng từ chối giao dịch.";
    case "Panic":
      return `Hợp đồng gặp lỗi nội bộ (Panic 0x${BigInt((a(0) as bigint | number | undefined) ?? 0).toString(16)}).`;
  }
  if (name.startsWith("ERC721")) return `Thao tác ERC-721 không hợp lệ (${name}).`;
  return `Hợp đồng từ chối giao dịch (${name}).`;
}

/**
 * Thông báo tiếng Việt cho mọi lỗi khi làm việc với hợp đồng:
 * custom error → câu dễ hiểu; từ chối ký, thiếu gas, nonce lệch, RPC lỗi, chưa deploy… → hướng dẫn cách sửa.
 */
export function contractErrorMessage(err: unknown): string {
  const decoded = decodeContractError(err);
  if (decoded) return describeContractError(decoded);

  const code = rpcErrorCode(err);
  const text = collectStrings(err, "message").join(" ");

  if (code === 4001 || code === "ACTION_REJECTED") return walletErrorMessage(err);
  if (code === -32002) return walletErrorMessage(err);
  if (isError(err, "INSUFFICIENT_FUNDS") || /insufficient funds/i.test(text)) {
    return "Ví không đủ ETH để trả phí gas. Trên Sepolia, hãy xin thêm ETH thử nghiệm từ faucet.";
  }
  if (isError(err, "NONCE_EXPIRED") || /nonce too (low|high)|invalid nonce/i.test(text)) {
    return "MetaMask đang dùng nonce cũ (thường do vừa khởi động lại node local). Vào MetaMask → Settings → Advanced → Clear activity tab data rồi thử lại.";
  }
  if (isError(err, "BAD_DATA") && (err as { value?: unknown }).value === "0x") {
    return "Không đọc được hợp đồng ở địa chỉ đã cấu hình: có thể node local vừa khởi động lại mà chưa deploy (chạy npm run deploy:local trong blockchain/), hoặc đang trỏ sai mạng.";
  }
  if (
    isError(err, "NETWORK_ERROR") ||
    isError(err, "TIMEOUT") ||
    isError(err, "SERVER_ERROR") ||
    /failed to fetch|ECONNREFUSED|could not detect network/i.test(text)
  ) {
    return "Không kết nối được mạng blockchain (RPC). Kiểm tra node Hardhat đang chạy (npm run node) hoặc kết nối Internet nếu dùng Sepolia.";
  }
  if (isError(err, "CALL_EXCEPTION")) {
    return "Hợp đồng từ chối giao dịch nhưng không trả về lý do. Kiểm tra lại dữ liệu nhập và thử lại.";
  }
  const short = (err as { shortMessage?: unknown } | null)?.shortMessage;
  return typeof short === "string" && short ? short : walletErrorMessage(err);
}

/** Thu thập mọi chuỗi ở khóa `key` (data / message) trong object lỗi lồng nhau, sâu tối đa 6 tầng. */
function collectStrings(err: unknown, key: "data" | "message"): string[] {
  const NESTED = ["error", "info", "data", "originalError", "cause"];
  const out: string[] = [];
  const seen = new Set<object>();
  const queue: Array<{ value: unknown; depth: number }> = [{ value: err, depth: 0 }];
  while (queue.length > 0) {
    const { value, depth } = queue.shift()!;
    if (!value || typeof value !== "object" || seen.has(value) || depth > 6) continue;
    seen.add(value);
    const record = value as Record<string, unknown>;
    const own = record[key];
    if (typeof own === "string") out.push(own);
    if (key === "message" && typeof record.shortMessage === "string") out.push(record.shortMessage);
    for (const k of NESTED) queue.push({ value: record[k], depth: depth + 1 });
  }
  return out;
}

function toArray(value: unknown): unknown[] {
  if (value == null) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "object" && Symbol.iterator in value) return Array.from(value as Iterable<unknown>);
  return [];
}
