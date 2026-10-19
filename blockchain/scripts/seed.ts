/**
 * Tạo dữ liệu mẫu trên node cục bộ để frontend/backend phát triển song song khi IPFS chưa xong:
 *   - Account #1: Trường ĐH (Education) · Account #2: Doanh nghiệp (Enterprise) · Account #3: Sinh viên
 *   - 1 bằng tốt nghiệp + 1 xác nhận kinh nghiệm làm việc cho sinh viên
 *
 *   npm run node          # terminal 1
 *   npm run deploy:local  # terminal 2
 *   npm run seed:local
 *
 * CID bên dưới là CID giữ chỗ (chưa có file thật trên IPFS). Khi Issuer Portal chạy được,
 * hãy phát hành chứng chỉ thật qua giao diện.
 */
import { network } from "hardhat";

import { loadDeployment } from "./lib/deployments.js";

const { ethers, networkName } = await network.create();
const { contracts } = loadDeployment(networkName);
const [admin, school, company, student] = await ethers.getSigners();

const registry = await ethers.getContractAt("CredentialRegistry", contracts.CredentialRegistry.address, admin);

const IssuerType = { Education: 0, Enterprise: 1 };
const CredentialType = { Degree: 0, Certificate: 1, WorkExperience: 2 };

// Lược đồ băm: keccak256(abi.encodePacked(bytes32 salt, string "<LABEL>:<value>")) — xem docs/04
const salt = "0x" + "11".repeat(32);
const personalHash = (label: "CCCD" | "GPA", value: string) =>
  ethers.solidityPackedKeccak256(["bytes32", "string"], [salt, `${label}:${value}`]);
const PLACEHOLDER_CID = "bafkreidvbhs33ighmljlvr7zbv2ywwzcmp5adtf4kqvlly67cy56bdtmve";

async function ensureIssuer(account: string, name: string, type: number, website: string) {
  if (await registry.isTrustedIssuer(account)) return console.log(`• Issuer đã có: ${name}`);
  await (await registry.addIssuer(account, name, type, website)).wait();
  console.log(`✔ Thêm issuer: ${name} (${account})`);
}

await ensureIssuer(school.address, "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM", IssuerType.Education, "https://www.uit.edu.vn");
await ensureIssuer(company.address, "Công ty TNHH ABC (demo)", IssuerType.Enterprise, "https://abc.example");

const samples = [
  {
    signer: school,
    req: {
      holder: student.address,
      credentialNo: "UIT-2026-HTTT-000001",
      credentialType: CredentialType.Degree,
      title: "Bằng Kỹ sư Hệ thống thông tin",
      citizenIdHash: personalHash("CCCD", "079205001234"),
      gpaHash: personalHash("GPA", "3.45/4"),
      documentHash: ethers.sha256(ethers.toUtf8Bytes("VeriCred sample diploma")),
      documentCID: PLACEHOLDER_CID,
      transcriptCID: PLACEHOLDER_CID,
      metadataCID: PLACEHOLDER_CID,
      expiresAt: 0n,
    },
  },
  {
    signer: company,
    req: {
      holder: student.address,
      credentialNo: "ABC-2026-WE-000001",
      credentialType: CredentialType.WorkExperience,
      title: "Xác nhận kinh nghiệm: Thực tập sinh Blockchain Developer (06/2026 - 09/2026)",
      citizenIdHash: personalHash("CCCD", "079205001234"),
      gpaHash: ethers.ZeroHash,
      documentHash: ethers.sha256(ethers.toUtf8Bytes("VeriCred sample work certificate")),
      documentCID: PLACEHOLDER_CID,
      transcriptCID: "",
      metadataCID: PLACEHOLDER_CID,
      expiresAt: 0n,
    },
  },
];

for (const { signer, req } of samples) {
  if (await registry.isCredentialNoUsed(req.credentialNo)) {
    console.log(`• Đã tồn tại: ${req.credentialNo}`);
    continue;
  }
  await (await registry.connect(signer).issueCredential(req)).wait();
  console.log(`✔ Phát hành ${req.credentialNo} cho ${student.address}`);
}

console.log(`
Dữ liệu thử cho Verifier Tool:
  Số hiệu : UIT-2026-HTTT-000001  (hoặc ABC-2026-WE-000001)
  Ví SV   : ${student.address}
  CCCD    : 079205001234   GPA: 3.45/4   salt: ${salt}
  Link    : http://localhost:5173/verify?no=UIT-2026-HTTT-000001&holder=${student.address}#s=${salt}
`);
