/**
 * Bộ test case end-to-end trên hợp đồng ĐÃ DEPLOY — minh chứng “triển khai và kiểm thử thành công trên testnet”
 * (rubric tiêu chí 1, docs/09). Chạy các nghiệp vụ và ràng buộc của CredentialRegistry + CredentialSBT rồi ghi
 * kết quả thành bảng Markdown có link giao dịch.
 *
 *   npm run e2e:sepolia   # ghi docs/10-test-case-e2e.md (link Etherscan)
 *   npm run e2e:local     # thử trước trên Hardhat node (npm run node + deploy:local), ghi ra thư mục tạm
 *
 * Cần 1 ví có DEFAULT_ADMIN_ROLE (SEPOLIA_PRIVATE_KEY hoặc keystore — cùng cấu hình với deploy:sepolia).
 * Chỉ gửi 4–6 giao dịch: thêm / gỡ một doanh nghiệp thử nghiệm, phát hành, thu hồi, và tự định danh ví chạy làm
 * trường thử nghiệm nếu ví đó chưa là đơn vị phát hành (gỡ lại ở cuối). Các ca bị chặn kiểm bằng eth_call
 * (mô phỏng giao dịch từ ví ngẫu nhiên, không cần private key, không tốn gas).
 * Dữ liệu thử nghiệm gắn nhãn “[Kiểm thử E2E]”, số hiệu bắt đầu bằng “E2E-”.
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import type { ContractTransactionResponse, Interface, LogDescription, TransactionReceipt } from "ethers";
import { network } from "hardhat";

import { loadDeployment, REPO_ROOT } from "./lib/deployments.js";

const IssuerType = { Education: 0, Enterprise: 1 } as const;
const CredentialType = { Degree: 0, Certificate: 1, WorkExperience: 2 } as const;
const Status = { NotFound: 0, Valid: 1, Revoked: 2, Expired: 3 } as const;
const STATUS_LABEL = ["NotFound", "Valid", "Revoked", "Expired"];
const PLACEHOLDER_CID = "bafkreidvbhs33ighmljlvr7zbv2ywwzcmp5adtf4kqvlly67cy56bdtmve";
const TAG = "[Kiểm thử E2E]";
const MIN_BALANCE_ETH = "0.003";
// Gas cả bộ test: ~1 triệu trên Hardhat, ~5,5 triệu trên Sepolia vì EIP-8037 tăng phí tạo trạng thái mới
// (addIssuer ~0,91 triệu, issueCredential ~3,03 triệu, revokeCredential ~0,58 triệu — docs/bao-cao/5.2)
const ESTIMATED_GAS = 6_000_000n;

interface Row {
  id: string;
  group: string;
  title: string;
  expected: string;
  actual: string;
  pass: boolean;
  evidence: string;
}

const { ethers, networkName } = await network.create();
const deployment = loadDeployment(networkName);
const registryAddress = deployment.contracts.CredentialRegistry.address;
const sbtAddress = deployment.contracts.CredentialSBT.address;
const [runner] = await ethers.getSigners();
const registry = await ethers.getContractAt("CredentialRegistry", registryAddress, runner);
const sbt = await ethers.getContractAt("CredentialSBT", sbtAddress, runner);
// Mô phỏng giao dịch (eth_call) với `from` tùy ý: ví không cần private key, không tốn gas
const readRegistry = registry.connect(ethers.provider);
const readSbt = sbt.connect(ethers.provider);

const explorer = deployment.chainId === 11155111 ? "https://sepolia.etherscan.io" : null;
const runId = `E2E-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(2).toString("hex").toUpperCase()}`;
const outsider = ethers.Wallet.createRandom().address; // ví chưa định danh, không có quyền gì
const enterprise = ethers.Wallet.createRandom().address; // doanh nghiệp thử nghiệm
const holder = ethers.Wallet.createRandom().address; // người nhận chứng chỉ thử nghiệm
const stranger = ethers.Wallet.createRandom().address;

const salt = ethers.hexlify(randomBytes(32));
const citizenIdHash = ethers.solidityPackedKeccak256(["bytes32", "string"], [salt, "CCCD:079205009999"]);
const documentHash = ethers.sha256(ethers.toUtf8Bytes(`${TAG} ${runId}`));

function request(overrides: Record<string, unknown> = {}) {
  return {
    holder,
    credentialNo: `${runId}-01`,
    credentialType: CredentialType.Degree,
    title: `${TAG} Bằng Kỹ sư Hệ thống thông tin`,
    citizenIdHash,
    gpaHash: ethers.ZeroHash,
    documentHash,
    documentCID: PLACEHOLDER_CID,
    transcriptCID: "",
    metadataCID: PLACEHOLDER_CID,
    expiresAt: 0n,
    ...overrides,
  };
}

// ─────────────────────────── Ghi nhận kết quả ───────────────────────────

const rows: Row[] = [];
const txs: Array<{ id: string; hash: string; gasUsed: bigint; fee: bigint }> = [];

function nextId(): string {
  return `TC${String(rows.length + 1).padStart(2, "0")}`;
}

function short(value: string): string {
  return /^0x[0-9a-fA-F]{40}$/.test(value) ? `${value.slice(0, 6)}…${value.slice(-4)}` : value;
}

function txLink(hash: string): string {
  return explorer ? `[tx ${hash.slice(0, 10)}…](${explorer}/tx/${hash})` : `tx \`${hash.slice(0, 10)}…\``;
}

function addressLink(address: string): string {
  return explorer ? `[\`${short(address)}\`](${explorer}/address/${address})` : `\`${short(address)}\``;
}

const ROLE_NAMES: Record<string, string> = {
  [ethers.ZeroHash]: "DEFAULT_ADMIN_ROLE",
  [ethers.id("ISSUER_ROLE")]: "ISSUER_ROLE",
  [ethers.id("MINTER_ROLE")]: "MINTER_ROLE",
};

function formatArg(arg: string): string {
  if (ROLE_NAMES[arg.toLowerCase()]) return ROLE_NAMES[arg.toLowerCase()];
  if (/^0x[0-9a-fA-F]{64}$/.test(arg)) return `${arg.slice(0, 6)}…${arg.slice(-4)}`;
  if (/^0x/.test(arg)) return short(arg);
  return /^\d+$/.test(arg) ? arg : `"${arg}"`;
}

function formatError(name: string, args: string[]): string {
  return `${name}(${args.map(formatArg).join(", ")})`;
}

function describe(err: unknown): string {
  const e = err as { shortMessage?: string; message?: string };
  return (e?.shortMessage ?? e?.message ?? String(err)).split("\n")[0].slice(0, 160);
}

/** Chuỗi revert data nằm lồng trong lỗi của ethers / Hardhat / RPC. */
function collectRevertData(err: unknown, depth = 0): string[] {
  if (!err || typeof err !== "object" || depth > 5) return [];
  const record = err as Record<string, unknown>;
  const found = typeof record.data === "string" && /^0x[0-9a-fA-F]{8}/.test(record.data) ? [record.data] : [];
  return [...found, ...["error", "info", "data", "cause"].flatMap((k) => collectRevertData(record[k], depth + 1))];
}

function decodeRevert(err: unknown): { name: string; args: string[] } | null {
  const revert = (err as { revert?: { name?: string; args?: Iterable<unknown> } } | null)?.revert;
  if (revert?.name) return { name: revert.name, args: Array.from(revert.args ?? [], String) };
  for (const data of collectRevertData(err)) {
    for (const iface of [registry.interface, sbt.interface] as Interface[]) {
      try {
        const parsed = iface.parseError(data);
        if (parsed) return { name: parsed.name, args: Array.from(parsed.args, String) };
      } catch {
        // dữ liệu không khớp interface này → thử interface tiếp theo
      }
    }
  }
  return null;
}

function parseEvent(receipt: TransactionReceipt, address: string, iface: Interface, name: string): LogDescription | null {
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== address.toLowerCase()) continue;
    try {
      const parsed = iface.parseLog(log);
      if (parsed?.name === name) return parsed;
    } catch {
      // log không thuộc interface này
    }
  }
  return null;
}

/**
 * RPC công cộng của testnet (VD publicnode) chia tải cho nhiều node; ngay sau khi có receipt, lệnh đọc kế tiếp có thể
 * rơi vào node chậm vài block và thấy trạng thái CŨ. Chờ đến khi 3 lần đọc liên tiếp đều đã qua block chứa giao dịch
 * (thêm 1 block xác nhận) rồi mới kiểm tra. Hardhat local tự đào khối theo giao dịch nên không cần chờ.
 */
async function settle(blockNumber: number) {
  if (networkName !== "sepolia") return;
  const target = blockNumber + 1;
  let streak = 0;
  for (let i = 0; i < 60 && streak < 3; i++) {
    streak = (await ethers.provider.getBlockNumber()) >= target ? streak + 1 : 0;
    if (streak < 3) await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

/** Giao dịch thật: gửi, chờ receipt (và RPC nhất quán), kiểm tra kết quả. */
async function expectTx(
  group: string,
  title: string,
  expected: string,
  send: () => Promise<ContractTransactionResponse>,
  verify: (receipt: TransactionReceipt) => Promise<[boolean, string]>,
): Promise<TransactionReceipt | null> {
  const id = nextId();
  try {
    const tx = await send();
    console.log(`⏳ ${id} ${title} (tx ${tx.hash})`);
    const receipt = await tx.wait();
    if (!receipt) throw new Error("Không nhận được receipt");
    await settle(receipt.blockNumber);
    txs.push({ id, hash: receipt.hash, gasUsed: receipt.gasUsed, fee: receipt.gasUsed * (receipt.gasPrice ?? 0n) });
    const [pass, actual] = await verify(receipt);
    rows.push({ id, group, title, expected, actual, pass, evidence: txLink(receipt.hash) });
    return receipt;
  } catch (err) {
    rows.push({ id, group, title, expected, actual: `Lỗi: ${describe(err)}`, pass: false, evidence: "—" });
    return null;
  }
}

/** Ca bị chặn: mô phỏng bằng eth_call, phải revert đúng custom error. */
async function expectRevert(group: string, title: string, error: string, args: string[] | null, call: () => Promise<unknown>) {
  const id = nextId();
  const expected = `Bị chặn: \`${args ? formatError(error, args) : error}\``;
  try {
    await call();
    rows.push({ id, group, title, expected, actual: "Không bị chặn", pass: false, evidence: "eth_call" });
  } catch (err) {
    const decoded = decodeRevert(err);
    const pass = decoded !== null && decoded.name === error && (!args || args.every((a, i) => decoded.args[i] === a));
    const actual = decoded ? `Bị chặn: \`${formatError(decoded.name, decoded.args)}\`` : `Lỗi khác: ${describe(err)}`;
    rows.push({ id, group, title, expected, actual, pass, evidence: "eth_call" });
  }
}

/** Đọc dữ liệu (view) và so với mong đợi. */
async function expectView(group: string, title: string, expected: string, check: () => Promise<[boolean, string]>) {
  const id = nextId();
  try {
    const [pass, actual] = await check();
    rows.push({ id, group, title, expected, actual, pass, evidence: "eth_call" });
  } catch (err) {
    rows.push({ id, group, title, expected, actual: `Lỗi: ${describe(err)}`, pass: false, evidence: "eth_call" });
  }
}

// ─────────────────────────── Kiểm tra trước khi chạy ───────────────────────────

if (!(await registry.hasRole(ethers.ZeroHash, runner.address))) {
  throw new Error(`Ví ${runner.address} không có DEFAULT_ADMIN_ROLE trên ${networkName}. Hãy dùng ví quản trị.`);
}
const balanceBefore = await ethers.provider.getBalance(runner.address);
// Đủ phí cho cả bộ test theo giá gas hiện tại, để không hết ETH giữa chừng (bỏ dở đơn vị thử nghiệm trên chuỗi)
const feeData = await ethers.provider.getFeeData();
const gasPrice = feeData.maxFeePerGas ?? feeData.gasPrice ?? 0n;
const minBalanceWei = [ethers.parseEther(MIN_BALANCE_ETH), gasPrice * ESTIMATED_GAS].reduce((a, b) => (a > b ? a : b));
if (balanceBefore < minBalanceWei) {
  throw new Error(
    `Ví ${runner.address} chỉ còn ${ethers.formatEther(balanceBefore)} ETH, cần ít nhất ${ethers.formatEther(minBalanceWei)} ETH ` +
      `(~${ESTIMATED_GAS / 1_000_000n} triệu gas × ${ethers.formatUnits(gasPrice, "gwei")} gwei).`,
  );
}
const profile = await registry.getIssuer(runner.address);
const runnerIsSchool = profile.active && Number(profile.issuerType) === IssuerType.Education;
if (profile.active && !runnerIsSchool) {
  throw new Error("Ví chạy đang là doanh nghiệp nên không phát hành được bằng tốt nghiệp. Hãy dùng ví quản trị khác.");
}

console.log(`Mạng: ${networkName} (chainId ${deployment.chainId}) · lần chạy ${runId}`);
console.log(`Ví chạy: ${runner.address} — số dư ${ethers.formatEther(balanceBefore)} ETH\n`);

// ─────────────────────────── A. Quản trị & phân quyền ───────────────────────────

const A = "Quản trị & phân quyền";
let addedSelf = false;
if (!runnerIsSchool) {
  addedSelf = true;
  await expectTx(
    A,
    "Ví quản trị tự định danh làm trường thử nghiệm",
    "Sự kiện `IssuerAdded`, `isTrustedIssuer` = true",
    () => registry.addIssuer(runner.address, `${TAG} Trường thử nghiệm`, IssuerType.Education, ""),
    async (r) => {
      const event = parseEvent(r, registryAddress, registry.interface, "IssuerAdded") !== null;
      const trusted = await registry.isTrustedIssuer(runner.address);
      return [event && trusted, `\`IssuerAdded\`: ${event ? "có" : "không"} · \`isTrustedIssuer\` = ${trusted}`];
    },
  );
}
await expectTx(
  A,
  "Ví quản trị thêm doanh nghiệp thử nghiệm",
  "Sự kiện `IssuerAdded`, `isTrustedIssuer` = true",
  () => registry.addIssuer(enterprise, `${TAG} Doanh nghiệp thử nghiệm`, IssuerType.Enterprise, ""),
  async (r) => {
    const event = parseEvent(r, registryAddress, registry.interface, "IssuerAdded") !== null;
    const trusted = await registry.isTrustedIssuer(enterprise);
    return [event && trusted, `\`IssuerAdded\`: ${event ? "có" : "không"} · \`isTrustedIssuer\` = ${trusted}`];
  },
);
await expectRevert(A, "Ví không phải quản trị thêm đơn vị", "AccessControlUnauthorizedAccount", null, () =>
  readRegistry.addIssuer.staticCall(outsider, "Giả mạo", IssuerType.Education, "", { from: outsider }),
);
await expectRevert(A, "Thêm lại đơn vị đang hoạt động", "IssuerAlreadyActive", null, () =>
  readRegistry.addIssuer.staticCall(enterprise, "Trùng", IssuerType.Enterprise, "", { from: runner.address }),
);
await expectRevert(A, "Thêm đơn vị với địa chỉ 0x000…000", "InvalidAddress", null, () =>
  readRegistry.addIssuer.staticCall(ethers.ZeroAddress, "Rỗng", IssuerType.Education, "", { from: runner.address }),
);
await expectRevert(A, "Thêm đơn vị không có tên", "MissingField", ["name"], () =>
  readRegistry.addIssuer.staticCall(stranger, "", IssuerType.Education, "", { from: runner.address }),
);

// ─────────────────────────── B. Phát hành ───────────────────────────

const B = "Phát hành";
const issued = request();
let credentialId = 0n;
await expectTx(
  B,
  "Trường phát hành bằng tốt nghiệp cho ví người nhận",
  "Sự kiện `CredentialIssued`; SBT được mint trong cùng giao dịch",
  () => registry.issueCredential(issued),
  async (r) => {
    const event = parseEvent(r, registryAddress, registry.interface, "CredentialIssued");
    credentialId = event ? (event.args.credentialId as bigint) : 0n;
    const minted = parseEvent(r, sbtAddress, sbt.interface, "Transfer") !== null;
    return [credentialId > 0n && minted, `\`CredentialIssued\` #${credentialId} · SBT mint: ${minted ? "có" : "không"}`];
  },
);
await expectView(B, "Xác thực số hiệu vừa phát hành (không cần ví)", "`isValid` = true, trạng thái Valid", async () => {
  const [isValid, status] = await readRegistry.verifyCredential(issued.credentialNo);
  return [isValid && Number(status) === Status.Valid, `\`isValid\` = ${isValid}, trạng thái ${STATUS_LABEL[Number(status)]}`];
});
await expectView(
  B,
  "Kiểm tra SBT của chứng chỉ",
  "`ownerOf` = người nhận, `tokenURI` trỏ metadata, `locked` = true, `checkOwnership` = true",
  async () => {
    const owner = await readSbt.ownerOf(credentialId);
    const uri = await readSbt.tokenURI(credentialId);
    const locked = await readSbt.locked(credentialId);
    const owns = await readSbt.checkOwnership(holder, credentialId);
    const pass = owner === holder && uri.endsWith(issued.metadataCID) && locked && owns;
    return [pass, `\`ownerOf\` ${short(owner)} · \`tokenURI\` ${uri.slice(0, 14)}… · \`locked\` = ${locked} · \`checkOwnership\` = ${owns}`];
  },
);
await expectRevert(B, "Phát hành trùng số hiệu", "CredentialNoAlreadyUsed", null, () =>
  readRegistry.issueCredential.staticCall(request(), { from: runner.address }),
);
await expectRevert(B, "Ví chưa được định danh phát hành", "NotTrustedIssuer", null, () =>
  readRegistry.issueCredential.staticCall(request({ credentialNo: `${runId}-02` }), { from: outsider }),
);
await expectRevert(B, "Doanh nghiệp phát hành bằng tốt nghiệp", "CredentialTypeNotAllowed", null, () =>
  readRegistry.issueCredential.staticCall(request({ credentialNo: `${runId}-03` }), { from: enterprise }),
);
await expectView(B, "Doanh nghiệp phát hành xác nhận kinh nghiệm (mô phỏng)", "Được phép, trả về mã chứng chỉ mới", async () => {
  const id = await readRegistry.issueCredential.staticCall(
    request({ credentialNo: `${runId}-04`, credentialType: CredentialType.WorkExperience, title: `${TAG} Xác nhận kinh nghiệm` }),
    { from: enterprise },
  );
  return [id > credentialId, `Được phép (mô phỏng trả về #${id})`];
});
const yesterday = BigInt(Math.floor(Date.now() / 1000) - 86_400);
await expectRevert(B, "Ngày hết hạn ở quá khứ", "InvalidExpiry", null, () =>
  readRegistry.issueCredential.staticCall(request({ credentialNo: `${runId}-05`, expiresAt: yesterday }), { from: runner.address }),
);
await expectRevert(B, "Thiếu tên văn bằng", "MissingField", ["title"], () =>
  readRegistry.issueCredential.staticCall(request({ credentialNo: `${runId}-06`, title: "" }), { from: runner.address }),
);
await expectRevert(B, "Thiếu mã băm CCCD", "MissingField", ["citizenIdHash"], () =>
  readRegistry.issueCredential.staticCall(request({ credentialNo: `${runId}-07`, citizenIdHash: ethers.ZeroHash }), {
    from: runner.address,
  }),
);
await expectRevert(B, "Ví người nhận là 0x000…000", "InvalidAddress", null, () =>
  readRegistry.issueCredential.staticCall(request({ credentialNo: `${runId}-08`, holder: ethers.ZeroAddress }), {
    from: runner.address,
  }),
);

// ─────────────────────────── C. Soulbound Token ───────────────────────────

const C = "Soulbound Token";
await expectRevert(C, "Người nhận chuyển SBT sang ví khác", "SoulboundTransferBlocked", null, () =>
  readSbt.transferFrom.staticCall(holder, stranger, credentialId, { from: holder }),
);
await expectRevert(C, "Người nhận ủy quyền (approve) SBT cho ví khác", "SoulboundApprovalBlocked", null, () =>
  readSbt.approve.staticCall(stranger, credentialId, { from: holder }),
);
await expectRevert(C, "Mint SBT trực tiếp, không qua CredentialRegistry", "AccessControlUnauthorizedAccount", null, () =>
  readSbt.mintCredential.staticCall(holder, 10n ** 12n, PLACEHOLDER_CID, { from: runner.address }),
);

// ─────────────────────────── D. Thu hồi & xác thực ───────────────────────────

const D = "Thu hồi & xác thực";
const reason = `${TAG} Cấp nhầm thông tin`;
await expectRevert(D, "Đơn vị khác thu hồi chứng chỉ không do mình cấp", "NotCredentialIssuer", null, () =>
  readRegistry.revokeCredential.staticCall(credentialId, "Không phải của tôi", { from: enterprise }),
);
await expectRevert(D, "Thu hồi không ghi lý do", "MissingField", ["reason"], () =>
  readRegistry.revokeCredential.staticCall(credentialId, "", { from: runner.address }),
);
await expectTx(
  D,
  "Đơn vị cấp thu hồi chứng chỉ kèm lý do",
  "Sự kiện `CredentialRevoked`",
  () => registry.revokeCredential(credentialId, reason),
  async (r) => {
    const event = parseEvent(r, registryAddress, registry.interface, "CredentialRevoked") !== null;
    return [event, `\`CredentialRevoked\`: ${event ? "có" : "không"}`];
  },
);
await expectView(D, "Xác thực sau khi thu hồi", "`isValid` = false, trạng thái Revoked, đúng lý do", async () => {
  const [isValid, status, credential] = await readRegistry.verifyCredential(issued.credentialNo);
  const pass = !isValid && Number(status) === Status.Revoked && credential.revocationReason === reason;
  return [pass, `\`isValid\` = ${isValid}, trạng thái ${STATUS_LABEL[Number(status)]}, lý do “${credential.revocationReason}”`];
});
await expectRevert(D, "Thu hồi lần thứ hai", "CredentialAlreadyRevoked", null, () =>
  readRegistry.revokeCredential.staticCall(credentialId, "Lần 2", { from: runner.address }),
);
await expectView(D, "Xác thực số hiệu không tồn tại", "`isValid` = false, trạng thái NotFound", async () => {
  const [isValid, status] = await readRegistry.verifyCredential(`${runId}-KHONG-TON-TAI`);
  return [!isValid && Number(status) === Status.NotFound, `\`isValid\` = ${isValid}, trạng thái ${STATUS_LABEL[Number(status)]}`];
});
await expectView(D, "Tra cứu theo ví người nhận và theo đơn vị cấp", "Cả hai danh sách đều có chứng chỉ vừa phát hành", async () => {
  const byHolder = Array.from(await readRegistry.getCredentialsByHolder(holder), (x) => BigInt(x));
  const byIssuer = Array.from(await readRegistry.getCredentialsByIssuer(runner.address), (x) => BigInt(x));
  const pass = byHolder.includes(credentialId) && byIssuer.includes(credentialId);
  return [pass, `Theo ví: [${byHolder.join(", ")}] · theo đơn vị: ${byIssuer.length} chứng chỉ, có #${credentialId}`];
});

// ─────────────────────────── E. Gỡ quyền đơn vị ───────────────────────────

const E = "Gỡ quyền đơn vị";
await expectTx(
  E,
  "Ví quản trị gỡ quyền doanh nghiệp thử nghiệm",
  "Sự kiện `IssuerRemoved`, `isTrustedIssuer` = false",
  () => registry.removeIssuer(enterprise),
  async (r) => {
    const event = parseEvent(r, registryAddress, registry.interface, "IssuerRemoved") !== null;
    const trusted = await registry.isTrustedIssuer(enterprise);
    return [event && !trusted, `\`IssuerRemoved\`: ${event ? "có" : "không"} · \`isTrustedIssuer\` = ${trusted}`];
  },
);
await expectRevert(E, "Đơn vị đã bị gỡ quyền phát hành chứng chỉ", "NotTrustedIssuer", null, () =>
  readRegistry.issueCredential.staticCall(
    request({ credentialNo: `${runId}-09`, credentialType: CredentialType.WorkExperience }),
    { from: enterprise },
  ),
);
await expectRevert(E, "Gỡ quyền một đơn vị lần thứ hai", "IssuerNotActive", null, () =>
  readRegistry.removeIssuer.staticCall(enterprise, { from: runner.address }),
);
if (addedSelf) {
  await expectTx(
    E,
    "Dọn dẹp: gỡ quyền trường thử nghiệm (chính ví chạy)",
    "Sự kiện `IssuerRemoved`",
    () => registry.removeIssuer(runner.address),
    async (r) => {
      const event = parseEvent(r, registryAddress, registry.interface, "IssuerRemoved") !== null;
      return [event, `\`IssuerRemoved\`: ${event ? "có" : "không"}`];
    },
  );
}

// ─────────────────────────── Xuất báo cáo ───────────────────────────

const passed = rows.filter((r) => r.pass).length;
const totalFee = txs.reduce((sum, t) => sum + t.fee, 0n);
const totalGas = txs.reduce((sum, t) => sum + t.gasUsed, 0n);
const balanceAfter = await ethers.provider.getBalance(runner.address);
const now = new Date();
const ranAt = [
  new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }).format(now),
  new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now),
].join(" ");
const networkLabel = deployment.chainId === 11155111 ? "Sepolia" : networkName;

const markdown = [
  "# 10 · Bộ test case end-to-end trên testnet",
  "",
  `> Sinh tự động bởi \`npm run e2e:${networkName === "sepolia" ? "sepolia" : "local"}\` (\`blockchain/scripts/e2e-testnet.ts\`) · ` +
    `mạng **${networkLabel}** (chainId ${deployment.chainId}) · ${ranAt} · mã lần chạy \`${runId}\``,
  `> \`CredentialRegistry\` ${addressLink(registryAddress)} · \`CredentialSBT\` ${addressLink(sbtAddress)} · ví chạy (quản trị) ${addressLink(runner.address)}`,
  "",
  `**Kết quả: ${passed}/${rows.length} đạt** · ${txs.length} giao dịch thật, tổng ${totalGas.toString()} gas, ` +
    `phí ${ethers.formatEther(totalFee)} ETH · các ca bị chặn kiểm bằng \`eth_call\` (mô phỏng giao dịch, không tốn gas).`,
  "",
  "| ID | Nhóm | Test case | Kết quả mong đợi | Kết quả thực tế | Đạt | Minh chứng |",
  "| --- | --- | --- | --- | --- | :---: | --- |",
  ...rows.map((r) => `| ${r.id} | ${r.group} | ${r.title} | ${r.expected} | ${r.actual} | ${r.pass ? "✅" : "❌"} | ${r.evidence} |`),
  "",
  "**Ghi chú**",
  "",
  "- Ví người nhận, doanh nghiệp thử nghiệm và ví “chưa định danh” là ví ngẫu nhiên sinh cho mỗi lần chạy; các ca bị chặn mô phỏng giao dịch từ chính các ví đó.",
  "- Trạng thái *Hết hạn* phải chờ qua thời điểm hết hạn nên được kiểm bằng unit test tua thời gian trong `blockchain/test/CredentialRegistry.ts`.",
  `- Dữ liệu thử nghiệm gắn nhãn “${TAG}”, số hiệu bắt đầu bằng \`${runId}\`; chứng chỉ thử nghiệm đã được thu hồi ngay trong bộ test.`,
  "",
].join("\n");

const outFile =
  networkName === "sepolia"
    ? path.join(REPO_ROOT, "docs", "10-test-case-e2e.md")
    : path.join(os.tmpdir(), `vericred-e2e-${networkName}.md`);
writeFileSync(outFile, markdown, "utf8");

for (const r of rows) console.log(`${r.pass ? "✔" : "✘"} ${r.id} [${r.group}] ${r.title} → ${r.actual}`);
console.log(`\nKết quả: ${passed}/${rows.length} đạt · ${txs.length} giao dịch · phí ${ethers.formatEther(totalFee)} ETH`);
console.log(`Số dư còn: ${ethers.formatEther(balanceAfter)} ETH`);
console.log(`→ Đã ghi ${outFile}`);
if (passed !== rows.length) process.exitCode = 1;
