// Kịch bản 2 — trọn vòng video demo trên Hardhat local + backend IPFS giả lập (mock-ipfs-backend.mjs):
// Issuer Portal phát hành bằng có bảng điểm mã hóa → Portfolio nhập gói bí mật, giải mã bảng điểm, tạo link →
// Verifier trên điện thoại (HỢP LỆ, bảng điểm, Retrieve + file bị sửa, CCCD/GPA, checkOwnership) → thu hồi →
// Portfolio / Verifier thấy ĐÃ THU HỒI → doanh nghiệp không có lựa chọn “Bằng tốt nghiệp”.
// Mỗi lần chạy dùng một số hiệu mới nên chạy lại được trên cùng một node.
import path from "node:path";

import { bodyText, clickByText, createChecker, openPage, typeInto, waitText } from "./helpers.mjs";

const SCHOOL = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8"; // account #1 — trường (seed.ts)
const COMPANY = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"; // account #2 — doanh nghiệp (seed.ts)
const STUDENT = "0x976EA74026E726554dB657fA54763abd0C3a0aa9"; // account #6 — sinh viên mới

export async function fullDemoFlow({ browser, baseUrl, mockUrl, demoDir, outDir, errors }) {
  const { results, check } = createChecker("Trọn vòng");
  const credentialNo = `UIT-2026-HTTT-E${Date.now().toString(36).toUpperCase().slice(-5)}`;
  const shot = (page, name) => page.screenshot({ path: path.join(outDir, name), fullPage: true });

  // 1. Trường phát hành bằng có bảng điểm (gõ số hiệu chữ thường → được chuẩn hóa)
  const issuer = await openPage(browser, { account: SCHOOL, errors });
  await issuer.goto(`${baseUrl}/issuer`, { waitUntil: "networkidle0" });
  await waitText(issuer, "Phát hành chứng chỉ mới");
  await typeInto(issuer, "#holder-address", STUDENT);
  await typeInto(issuer, "#holder-name", "Nguyễn Văn A");
  await typeInto(issuer, "#citizen-id", "079205001234");
  await typeInto(issuer, "#credential-no", credentialNo.toLowerCase());
  await typeInto(issuer, "#credential-title", "Bằng Kỹ sư Hệ thống thông tin");
  await typeInto(issuer, "#major", "Hệ thống thông tin");
  await typeInto(issuer, "#degree-level", "Kỹ sư");
  await typeInto(issuer, "#gpa", "3.45");
  await (await issuer.$("#document-file")).uploadFile(path.join(demoDir, "bang-tot-nghiep.pdf"));
  await (await issuer.$("#transcript-file")).uploadFile(path.join(demoDir, "bang-diem.pdf"));
  await clickByText(issuer, "button[type=submit]", "Ký xác nhận");
  await waitText(issuer, `Đã phát hành chứng chỉ ${credentialNo}`, 60_000);
  check("Issuer Portal phát hành bằng có bảng điểm", true, credentialNo);
  const codes = await issuer.$$eval(".secret-bundle .kv dd code", (els) => els.map((e) => e.innerText));
  const bundle = { version: 1, credentialNo: codes[0], salt: codes[1], transcriptKey: codes[2] };
  check("Gói bí mật có salt + khóa bảng điểm", /^0x[0-9a-f]{64}$/i.test(bundle.salt) && bundle.transcriptKey?.length === 43);
  const uploads = (await (await fetch(`${mockUrl}/api/_uploads`)).json()).filter((u) => String(u.name).startsWith(credentialNo));
  check("3 lần upload IPFS đều kèm chữ ký ví (RBAC)", uploads.length === 3 && uploads.every((u) => u.hasAuth));
  await shot(issuer, "issuer-da-phat-hanh.png");

  // 2. Sinh viên: Portfolio đọc metadata từ IPFS, nhập gói, giải mã bảng điểm, tạo link có #s và #k
  const student = await openPage(browser, { account: STUDENT, errors });
  await student.goto(`${baseUrl}/portfolio`, { waitUntil: "networkidle0" });
  await waitText(student, "Nguyễn Văn A");
  check("Portfolio hiện bằng vừa phát hành + metadata IPFS", (await bodyText(student)).includes(credentialNo));
  check("Chưa có gói → bảng điểm yêu cầu khóa", (await bodyText(student)).includes("Cần khóa giải mã"));
  await typeInto(student, "#secret-json", JSON.stringify(bundle));
  await clickByText(student, ".secret-import button[type=submit]", "Lưu gói bí mật");
  await waitText(student, "Đã lưu gói bí mật");
  const options = await student.$$eval(".share-options input", (els) => els.map((e) => [e.checked, e.disabled]));
  check("Có gói → kèm được cả salt và khóa", JSON.stringify(options) === "[[true,false],[true,false]]");
  const link = await student.$eval("#share-link", (el) => el.value);
  check("Link có #s và #k", link.includes(`#s=${bundle.salt}&k=${bundle.transcriptKey}`));
  await clickByText(student, "button", "Xem bảng điểm");
  await waitText(student, "Tải bảng điểm đã giải mã");
  check("Portfolio giải mã bảng điểm AES-GCM", true);
  await student.bringToFront(); // bảng điểm đã giải mã mở ở tab mới
  await shot(student, "portfolio-co-bang-diem.png");

  // 3. Nhà tuyển dụng mở link trên màn hình điện thoại, không ví
  const recruiter = await openPage(browser, { viewport: { width: 390, height: 844 }, errors });
  await recruiter.goto(link, { waitUntil: "networkidle0" });
  await waitText(recruiter, "HỢP LỆ");
  await waitText(recruiter, "Nguyễn Văn A");
  check("Verifier: HỢP LỆ + tên người nhận", true);
  await clickByText(recruiter, "button", "Xem bảng điểm");
  await waitText(recruiter, "Tải bảng điểm đã giải mã");
  check("Verifier giải mã bảng điểm bằng khóa trong link", true);
  await recruiter.bringToFront();
  await clickByText(recruiter, "button", "Retrieve từ IPFS");
  await waitText(recruiter, "Khớp — file nguyên vẹn");
  check("Retrieve file bằng → SHA-256 khớp on-chain", true);
  await (await recruiter.$(".dropzone input[type=file]")).uploadFile(path.join(demoDir, "bang-tot-nghiep-da-sua.pdf"));
  await waitText(recruiter, "Không khớp — file đã bị chỉnh sửa");
  check("File bằng bị sửa → Không khớp", true);
  await typeInto(recruiter, "#pdc-cccd", "079205001234");
  await typeInto(recruiter, "#pdc-gpa", "3.45");
  await clickByText(recruiter, "button", "Đối chiếu");
  await recruiter.waitForFunction(
    () => [...document.querySelectorAll(".kv .badge")].filter((b) => b.innerText === "Khớp").length === 2,
    { timeout: 5000, polling: 200 },
  );
  check("CCCD + GPA → Khớp", true);
  await typeInto(recruiter, "#pdc-cccd", "079205001235");
  await clickByText(recruiter, "button", "Đối chiếu");
  await waitText(recruiter, "Không khớp");
  check("CCCD sai một số → Không khớp", true);
  await waitText(recruiter, "Ví ứng viên đang nắm giữ SBT của bằng này");
  check("checkOwnership với ví trong link", true);
  await shot(recruiter, "verifier-dien-thoai-day-du.png");

  // 4. Trường thu hồi kèm lý do
  await issuer.bringToFront();
  await clickByText(issuer, "button", "Phát hành chứng chỉ khác");
  await waitText(issuer, "Chứng chỉ đã phát hành");
  let revoked = false;
  for (const row of await issuer.$$("table.data tbody tr")) {
    if ((await row.evaluate((el) => el.innerText)).includes(credentialNo)) {
      await (await row.$("button")).click();
      await issuer.waitForSelector("form.confirm input");
      await issuer.type("form.confirm input", "Sai thông tin ngành học");
      await clickByText(issuer, "form.confirm button[type=submit]", "Xác nhận thu hồi");
      revoked = true;
      break;
    }
  }
  check("Tìm thấy dòng chứng chỉ để thu hồi", revoked);
  await issuer.waitForFunction(
    (no) => [...document.querySelectorAll("table.data tbody tr")].some((r) => r.innerText.includes(no) && r.innerText.includes("Đã thu hồi")),
    { timeout: 30_000, polling: 300 },
    credentialNo,
  );
  check("Issuer Portal: Đã thu hồi", true);

  // 5. Portfolio và Verifier cập nhật
  await student.bringToFront();
  await student.reload({ waitUntil: "networkidle0" });
  await waitText(student, "Chứng chỉ đã bị đơn vị cấp thu hồi");
  const studentBody = await bodyText(student);
  check("Portfolio: lý do thu hồi + cảnh báo khi chia sẻ", studentBody.includes("Sai thông tin ngành học") && studentBody.includes("“ĐÃ THU HỒI”"));
  await recruiter.bringToFront();
  await recruiter.reload({ waitUntil: "networkidle0" });
  await waitText(recruiter, "ĐÃ THU HỒI");
  check("Verifier: ĐÃ THU HỒI kèm lý do", (await bodyText(recruiter)).includes("Lý do: Sai thông tin ngành học"));

  // 6. Doanh nghiệp chỉ thấy loại chứng chỉ được phép
  const company = await openPage(browser, { account: COMPANY, errors });
  await company.goto(`${baseUrl}/issuer`, { waitUntil: "networkidle0" });
  await waitText(company, "Phát hành chứng chỉ mới");
  const types = await company.$$eval("#credential-type option", (els) => els.map((e) => e.innerText));
  check("Doanh nghiệp không có lựa chọn “Bằng tốt nghiệp”", !types.includes("Bằng tốt nghiệp"), types.join(", "));

  for (const p of await browser.pages()) await p.close().catch(() => {});
  return results;
}
