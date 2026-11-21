/**
 * Seed dữ liệu mẫu lên mạng Sepolia với ảnh + PDF + metadata JSON thật trên IPFS (Pinata),
 * đồng thời thu thập `gasUsed` thực tế từ receipt cho báo cáo (TV-7 / docs/07).
 *
 *   npm run seed:sepolia
 *
 * Biến môi trường tùy chọn (không bắt buộc):
 *   PINATA_JWT           — đọc tự động từ env hoặc backend/.env để upload file/metadata thật lên IPFS
 *   SEED_STUDENT_ADDRESS — ví nhận SBT (mặc định: chính ví deployer để tiện kiểm tra MetaMask)
 *   SEED_EXTRA_ADMIN     — ví phụ cần cấp DEFAULT_ADMIN_ROLE (VD: ví nhóm trưởng Bằng)
 *   SEED_METADATA_CID    — dùng sẵn CID nếu không truyền PINATA_JWT
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";

import { network } from "hardhat";

import { loadDeployment, REPO_ROOT } from "./lib/deployments.js";

const PINATA_UPLOAD_URL = "https://uploads.pinata.cloud/v3/files";
const FALLBACK_CID = "bafkreidvbhs33ighmljlvr7zbv2ywwzcmp5adtf4kqvlly67cy56bdtmve";
const SAMPLE_SALT = "0x" + "11".repeat(32);
const SAMPLE_CCCD = "079205001234";
const SAMPLE_GPA = "3.45/4";

const IssuerType = { Education: 0, Enterprise: 1 } as const;
const CredentialType = { Degree: 0, Certificate: 1, WorkExperience: 2 } as const;

interface GasRecord {
  action: string;
  txHash: string;
  blockNumber: number;
  gasUsed: bigint;
  gasPrice: bigint;
  feeWei: bigint;
}

function loadPinataJwt(): string | null {
  if (process.env.PINATA_JWT?.trim()) return process.env.PINATA_JWT.trim();
  const backendEnv = path.join(REPO_ROOT, "backend", ".env");
  if (existsSync(backendEnv)) {
    process.loadEnvFile(backendEnv);
    if (process.env.PINATA_JWT?.trim()) return process.env.PINATA_JWT.trim();
  }
  return null;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/** Tạo ảnh PNG huy hiệu 256×256 hợp lệ để MetaMask hiển thị NFT SBT. */
function buildBadgePng(): Buffer {
  const size = 256;
  const stride = 1 + size * 4;
  const raw = Buffer.alloc(stride * size);

  for (let y = 0; y < size; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter None
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      const border = x < 12 || x >= size - 12 || y < 12 || y >= size - 12;
      const innerBorder = x >= 22 && x < size - 22 && y >= 22 && y < size - 22 && (x < 26 || x >= size - 26 || y < 26 || y >= size - 26);
      const dx = Math.abs(x - size / 2);
      const dy = Math.abs(y - size / 2);
      const diamond = dx + dy < 68 && dx + dy > 52;
      const centerDot = dx * dx + dy * dy < 24 * 24;

      if (border) {
        // Viền xanh đậm UIT
        raw[px] = 23;
        raw[px + 1] = 48;
        raw[px + 2] = 96;
      } else if (innerBorder || diamond || centerDot) {
        // Huy hiệu vàng ánh kim
        raw[px] = 217;
        raw[px + 1] = 169;
        raw[px + 2] = 56;
      } else {
        // Nền xanh navy
        raw[px] = 15;
        raw[px + 1] = 23;
        raw[px + 2] = 42;
      }
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Tạo file PDF 1 trang hợp lệ (không phụ thuộc thư viện ngoài) làm văn bằng mẫu. */
function buildSamplePdf(credentialNo: string, title: string, holder: string): Buffer {
  const streamText = `BT\n/F1 18 Tf\n56 740 Td\n(VeriCred - Sample Credential) Tj\n0 -32 Td\n/F1 12 Tf\n(Credential No: ${credentialNo}) Tj\n0 -22 Td\n(Title: ${title}) Tj\n0 -22 Td\n(Holder: ${holder}) Tj\n0 -22 Td\n(Note: Demo data on Ethereum Sepolia Testnet) Tj\nET\n`;
  const objs = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamText, "ascii")} >>\nstream\n${streamText}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(out, "ascii"));
    out += obj;
  }
  const xrefPos = Buffer.byteLength(out, "ascii");
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    out += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, "ascii");
}

async function uploadToPinata(jwt: string, data: Buffer, filename: string, contentType: string): Promise<string> {
  const form = new FormData();
  form.append("network", "public");
  form.append("name", filename);
  form.append("file", new Blob([new Uint8Array(data)], { type: contentType }), filename);

  const res = await fetch(PINATA_UPLOAD_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}` },
    body: form,
  });

  if (!res.ok) {
    throw new Error(`Pinata upload thất bại (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as { data?: { cid?: string } };
  if (!json.data?.cid) {
    throw new Error("Pinata không trả về data.cid");
  }
  return json.data.cid;
}

function sha256Hex(data: Buffer): string {
  return "0x" + createHash("sha256").update(data).digest("hex");
}

const { ethers, networkName } = await network.create();
if (networkName !== "sepolia") {
  throw new Error(`Script này dành cho mạng sepolia (hiện tại: ${networkName}). Dùng npm run seed:local cho localhost.`);
}

const deployment = loadDeployment("sepolia");
const [deployer] = await ethers.getSigners();
const registry = await ethers.getContractAt("CredentialRegistry", deployment.contracts.CredentialRegistry.address, deployer);

const studentAddress = process.env.SEED_STUDENT_ADDRESS?.trim() || deployer.address;
if (!ethers.isAddress(studentAddress)) {
  throw new Error(`SEED_STUDENT_ADDRESS không hợp lệ: ${studentAddress}`);
}

const balanceBefore = await ethers.provider.getBalance(deployer.address);
console.log(`Mạng: ${networkName} (chainId ${deployment.chainId})`);
console.log(`Deployer / Issuer: ${deployer.address} — số dư ${ethers.formatEther(balanceBefore)} ETH`);
console.log(`Holder nhận SBT  : ${studentAddress}\n`);

const gasRecords: GasRecord[] = [];
async function trackTx(action: string, txPromise: Promise<import("ethers").ContractTransactionResponse>) {
  const tx = await txPromise;
  console.log(`⏳ ${action} (tx ${tx.hash})...`);
  const receipt = await tx.wait();
  if (!receipt) throw new Error(`Không nhận được receipt cho ${action}`);
  const gasPrice = receipt.gasPrice ?? 0n;
  gasRecords.push({
    action,
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed,
    gasPrice,
    feeWei: receipt.gasUsed * gasPrice,
  });
  console.log(`✔ ${action}: gasUsed = ${receipt.gasUsed.toString()} (block ${receipt.blockNumber})`);
  return receipt;
}

// 1. Cấp quyền admin bổ sung (nếu có SEED_EXTRA_ADMIN)
const extraAdmin = process.env.SEED_EXTRA_ADMIN?.trim();
if (extraAdmin) {
  if (!ethers.isAddress(extraAdmin)) throw new Error(`SEED_EXTRA_ADMIN không hợp lệ: ${extraAdmin}`);
  const adminRole = await registry.DEFAULT_ADMIN_ROLE();
  if (await registry.hasRole(adminRole, extraAdmin)) {
    console.log(`• ${extraAdmin} đã có DEFAULT_ADMIN_ROLE`);
  } else {
    await trackTx(`grantRole(DEFAULT_ADMIN_ROLE) → ${extraAdmin}`, registry.grantRole(adminRole, extraAdmin));
  }
}

// 2. Đăng ký deployer làm Education issuer để phát hành dữ liệu mẫu
const issuerProfile = await registry.getIssuer(deployer.address);
if (issuerProfile.active && Number(issuerProfile.issuerType) === IssuerType.Education) {
  console.log(`• Issuer Education đã active: ${issuerProfile.name}`);
} else {
  if (issuerProfile.active) {
    await trackTx("removeIssuer(deployer) để đổi loại", registry.removeIssuer(deployer.address));
  }
  await trackTx(
    "addIssuer(Education)",
    registry.addIssuer(
      deployer.address,
      "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM (Seed)",
      IssuerType.Education,
      "https://www.uit.edu.vn",
    ),
  );
}

// 3. Chuẩn bị file & metadata trên IPFS (Pinata)
const pinataJwt = loadPinataJwt();
const personalHash = (label: "CCCD" | "GPA", value: string) =>
  ethers.solidityPackedKeccak256(["bytes32", "string"], [SAMPLE_SALT, `${label}:${value}`]);

const sample1No = "UIT-2026-HTTT-SEED01";
const sample1Title = "Bằng Kỹ sư Hệ thống thông tin";
const sample2No = "UIT-2026-CC-SEED02";
const sample2Title = "Chứng chỉ Blockchain Cơ bản (Mẫu thu hồi)";

const pdf1 = buildSamplePdf(sample1No, "Ky su He thong thong tin", studentAddress);
const pdf2 = buildSamplePdf(sample2No, "Chung chi Blockchain Co ban (Revoked)", studentAddress);

let id1: bigint = await registry.getCredentialIdByNo(sample1No);
let id2: bigint = await registry.getCredentialIdByNo(sample2No);
const needSample1 = id1 === 0n;
const needSample2 = id2 === 0n;

let imageCid = process.env.SEED_IMAGE_CID?.trim() || "";
let doc1Cid = process.env.SEED_DOC_CID?.trim() || FALLBACK_CID;
let meta1Cid = process.env.SEED_METADATA_CID?.trim() || FALLBACK_CID;
let doc2Cid = FALLBACK_CID;
let meta2Cid = FALLBACK_CID;

if ((needSample1 || needSample2) && pinataJwt && (!process.env.SEED_METADATA_CID || !imageCid)) {
  console.log("\n📤 Đang upload ảnh huy hiệu + PDF mẫu + metadata JSON lên Pinata IPFS...");
  const badgePng = buildBadgePng();
  imageCid = await uploadToPinata(pinataJwt, badgePng, "vericred-sbt-badge.png", "image/png");
  doc1Cid = await uploadToPinata(pinataJwt, pdf1, "bang-tot-nghiep-seed01.pdf", "application/pdf");
  doc2Cid = await uploadToPinata(pinataJwt, pdf2, "chung-chi-seed02.pdf", "application/pdf");

  const meta1 = {
    name: `${sample1Title} — ${sample1No}`,
    description:
      "Văn bằng tốt nghiệp minh họa do Trường ĐH Công nghệ Thông tin cấp trên Sepolia Testnet (VeriCred).",
    image: `ipfs://${imageCid}`,
    external_url: `http://localhost:5173/verify?no=${sample1No}`,
    attributes: [
      { trait_type: "Loại", value: "Bằng tốt nghiệp" },
      { trait_type: "Đơn vị cấp", value: "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM" },
      { trait_type: "Ngành", value: "Hệ thống thông tin" },
      { trait_type: "Năm tốt nghiệp", value: 2026, display_type: "number" },
      { trait_type: "Chuẩn Token", value: "Soulbound ERC-5192" },
    ],
    credential: {
      schemaVersion: "1.0",
      credentialNo: sample1No,
      type: "Degree",
      title: sample1Title,
      issuer: {
        name: "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM (Seed)",
        address: deployer.address,
        type: "Education",
        website: "https://www.uit.edu.vn",
      },
      holder: {
        name: "Thái Văn Vũ (Demo)",
        address: studentAddress,
      },
      issueDate: "2026-11-18",
      expiryDate: null,
      program: {
        institution: "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM",
        major: "Hệ thống thông tin",
        degreeLevel: "Kỹ sư",
        graduationYear: 2026,
      },
      document: {
        cid: doc1Cid,
        sha256: sha256Hex(pdf1),
        mimeType: "application/pdf",
        fileName: "bang-tot-nghiep-seed01.pdf",
      },
      privacy: {
        hashScheme: "keccak256(abi.encodePacked(bytes32 salt, string label:value))",
        fields: ["CCCD", "GPA"],
      },
    },
  };

  const meta2 = {
    name: `${sample2Title} — ${sample2No}`,
    description: "Chứng chỉ minh họa dùng để kiểm thử luồng thu hồi (revokeCredential) trên Sepolia.",
    image: `ipfs://${imageCid}`,
    external_url: `http://localhost:5173/verify?no=${sample2No}`,
    attributes: [
      { trait_type: "Loại", value: "Chứng chỉ" },
      { trait_type: "Đơn vị cấp", value: "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM" },
    ],
    credential: {
      schemaVersion: "1.0",
      credentialNo: sample2No,
      type: "Certificate",
      title: sample2Title,
      issuer: {
        name: "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM (Seed)",
        address: deployer.address,
        type: "Education",
        website: "https://www.uit.edu.vn",
      },
      holder: {
        name: "Thái Văn Vũ (Demo)",
        address: studentAddress,
      },
      issueDate: "2026-11-18",
      expiryDate: null,
      document: {
        cid: doc2Cid,
        sha256: sha256Hex(pdf2),
        mimeType: "application/pdf",
        fileName: "chung-chi-seed02.pdf",
      },
      privacy: {
        hashScheme: "keccak256(abi.encodePacked(bytes32 salt, string label:value))",
        fields: ["CCCD"],
      },
    },
  };

  meta1Cid = await uploadToPinata(
    pinataJwt,
    Buffer.from(JSON.stringify(meta1, null, 2), "utf-8"),
    `metadata-${sample1No}.json`,
    "application/json",
  );
  meta2Cid = await uploadToPinata(
    pinataJwt,
    Buffer.from(JSON.stringify(meta2, null, 2), "utf-8"),
    `metadata-${sample2No}.json`,
    "application/json",
  );
  console.log(`✔ Pinata IPFS ready: image=${imageCid}, meta1=${meta1Cid}, meta2=${meta2Cid}\n`);
} else if (!needSample1 && !needSample2) {
  console.log("• Cả 2 chứng chỉ mẫu đã tồn tại trên Sepolia — bỏ qua upload Pinata trùng lặp.\n");
} else {
  console.log("ℹ Không tìm thấy PINATA_JWT — dùng CID giữ chỗ (MetaMask sẽ không tải được ảnh thật).\n");
}

// 4. Phát hành chứng chỉ #1 (Valid) và chứng chỉ #2 (Issue → Revoke để lấy đủ gas thật)
if (!needSample1) {
  console.log(`• Đã tồn tại: ${sample1No} (id=${id1})`);
} else {
  await trackTx(`issueCredential(${sample1No})`, registry.issueCredential({
    holder: studentAddress,
    credentialNo: sample1No,
    credentialType: CredentialType.Degree,
    title: sample1Title,
    citizenIdHash: personalHash("CCCD", SAMPLE_CCCD),
    gpaHash: personalHash("GPA", SAMPLE_GPA),
    documentHash: sha256Hex(pdf1),
    documentCID: doc1Cid,
    transcriptCID: "",
    metadataCID: meta1Cid,
    expiresAt: 0n,
  }));
  id1 = await registry.getCredentialIdByNo(sample1No);
}

if (id2 === 0n) {
  await trackTx(`issueCredential(${sample2No})`, registry.issueCredential({
    holder: studentAddress,
    credentialNo: sample2No,
    credentialType: CredentialType.Certificate,
    title: sample2Title,
    citizenIdHash: personalHash("CCCD", SAMPLE_CCCD),
    gpaHash: ethers.ZeroHash,
    documentHash: sha256Hex(pdf2),
    documentCID: doc2Cid,
    transcriptCID: "",
    metadataCID: meta2Cid,
    expiresAt: 0n,
  }));
  id2 = await registry.getCredentialIdByNo(sample2No);
} else {
  console.log(`• Đã tồn tại: ${sample2No} (id=${id2})`);
}

const cred2 = await registry.getCredential(id2);
if (cred2.revoked) {
  console.log(`• ${sample2No} đã được thu hồi trước đó`);
} else {
  await trackTx(
    `revokeCredential(${sample2No})`,
    registry.revokeCredential(id2, "Thu hồi mẫu để kiểm thử trạng thái Revoked và đo gas Sepolia"),
  );
}

const cred1 = await registry.getCredential(id1);
const balanceAfter = await ethers.provider.getBalance(deployer.address);

console.log("\n══════════════════ TỔNG KẾT GAS SEPOLIA ══════════════════");
for (const r of gasRecords) {
  console.log(
    `${r.action.padEnd(32)} | block ${r.blockNumber} | gas ${r.gasUsed.toString().padStart(8)} | ${ethers.formatUnits(r.gasPrice, "gwei")} gwei | ${ethers.formatEther(r.feeWei)} ETH | ${r.txHash}`,
  );
}
console.log(`Số dư ví còn lại: ${ethers.formatEther(balanceAfter)} ETH`);
console.log(`
Thông tin test MetaMask & Verifier (Sepolia):
  CredentialSBT   : ${deployment.contracts.CredentialSBT.address}
  Token ID (Valid): ${id1.toString()} (${sample1No})
  Token ID (Rev.) : ${id2.toString()} (${sample2No})
  Ví holder       : ${studentAddress}
  CCCD / GPA      : ${SAMPLE_CCCD} / ${SAMPLE_GPA}
  Salt            : ${SAMPLE_SALT}
  metadataCID #1  : ${cred1.metadataCID}
`);
