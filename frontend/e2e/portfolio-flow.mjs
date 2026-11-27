// Kịch bản 1 — User Portfolio → link chia sẻ → Verifier, trên dữ liệu `npm run seed:local`
// (ví sinh viên = account #3 giữ 2 chứng chỉ, salt seed 0x11…11). Trang chỉ đọc nên chạy lại bao nhiêu lần cũng được.
import path from "node:path";

import { bodyText, clickByText, createChecker, openPage, typeInto, waitText } from "./helpers.mjs";

const STUDENT = "0x90F79bf6EB2c4f870365E785982E1f101E93b906"; // account #3 trong blockchain/scripts/seed.ts
const EMPTY = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"; // account #5: chưa có chứng chỉ
const SALT = `0x${"11".repeat(32)}`;
const BUNDLE = JSON.stringify({ version: 1, credentialNo: "UIT-2026-HTTT-000001", salt: SALT });

export async function portfolioFlow({ browser, baseUrl, outDir, errors }) {
  const { results, check } = createChecker("Portfolio");
  const shot = (page, name) => page.screenshot({ path: path.join(outDir, name), fullPage: true });

  // 1. Ví sinh viên tự kết nối lại (eth_accounts), đọc 2 chứng chỉ seed
  const page = await openPage(browser, { account: STUDENT, errors });
  await page.goto(`${baseUrl}/portfolio`, { waitUntil: "networkidle0" });
  await waitText(page, "Chứng chỉ của bạn");
  let body = await bodyText(page);
  check("Đọc chứng chỉ của ví sinh viên", body.includes("UIT-2026-HTTT-000001") && body.includes("ABC-2026-WE-000001"));
  check("Tóm tắt trạng thái", body.includes("2 chứng chỉ · 2 hợp lệ"));
  const tiles = await page.$$eval(".credential-tile", (els) => els.map((e) => e.innerText));
  check("Hai thẻ, mới phát hành lên đầu", tiles.length === 2 && tiles[0].includes("ABC-2026-WE-000001"));
  await shot(page, "portfolio-1-danh-sach.png");

  // 2. Chọn bằng tốt nghiệp: chưa có gói → link chỉ có phần công khai, không chọn được kèm salt
  await (await page.$$(".credential-tile"))[1].click();
  await waitText(page, "Bằng Kỹ sư Hệ thống thông tin");
  let link = await page.$eval("#share-link", (el) => el.value);
  check("Chưa có gói → link không có fragment", !link.includes("#") && link.includes(`holder=${STUDENT}`), link);
  check("Chưa có gói → không chọn được kèm salt", await page.$eval(".share-options input", (el) => el.disabled));

  // 3. Nhập gói: nội dung lạ / gói của chứng chỉ khác / link chia sẻ dán nhầm → lỗi rõ ràng; gói đúng → lưu
  async function paste(text) {
    await typeInto(page, "#secret-json", text);
    await clickByText(page, ".secret-import button[type=submit]", "Lưu gói bí mật");
  }
  await paste("xin chào");
  await waitText(page, "Gói bí mật phải là nội dung JSON");
  check("Nội dung lạ → báo lỗi JSON", true);
  await paste(JSON.stringify({ version: 1, credentialNo: "KHONG-CO-001", salt: SALT }));
  await waitText(page, "không có trong ví đang kết nối");
  check("Gói không thuộc ví → báo lỗi", true);
  await paste(`${baseUrl}/verify?no=UIT-2026-HTTT-000001`);
  await waitText(page, "Đây là link chia sẻ dành cho nhà tuyển dụng");
  check("Dán nhầm link chia sẻ → giải thích rõ", true);
  await paste(BUNDLE);
  await waitText(page, "Đã lưu gói bí mật");
  body = await bodyText(page);
  check("Gói đúng → đã lưu, salt chỉ hiện rút gọn", body.includes("0x1111…1111") && !body.includes(SALT));
  link = await page.$eval("#share-link", (el) => el.value);
  check("Link có salt trong fragment", link.endsWith(`#s=${SALT}`), link);
  check("Có mã QR của link", Boolean(await page.$(".share-body svg")));
  await page.click(".share-options input");
  check("Bỏ kèm salt → link không còn fragment", !(await page.$eval("#share-link", (el) => el.value)).includes("#"));
  await page.click(".share-options input");
  await shot(page, "portfolio-2-da-nhap-goi.png");

  // 4. Tải lại trang → gói vẫn còn; thêm NFT vào MetaMask
  await page.reload({ waitUntil: "networkidle0" });
  await waitText(page, "Chứng chỉ của bạn");
  check("Tải lại → vẫn “Đã có gói bí mật”", (await bodyText(page)).includes("Đã có gói bí mật"));
  check("localStorage lưu theo mạng", Boolean(await page.evaluate(() => localStorage.getItem("vericred-secrets-31337"))));
  await (await page.$$(".credential-tile"))[1].click();
  await clickByText(page, "button", "Thêm NFT vào MetaMask");
  await page.waitForFunction(() => window.__watchedAsset !== null, { timeout: 5000, polling: 200 });
  const watched = await page.evaluate(() => window.__watchedAsset);
  check("wallet_watchAsset đúng tokenId", watched?.options?.tokenId === "1", JSON.stringify(watched));

  // 5. Nhà tuyển dụng (không ví, màn hình điện thoại) mở link
  const recruiter = await openPage(browser, { viewport: { width: 390, height: 844 }, errors });
  await recruiter.goto(link, { waitUntil: "networkidle0" });
  await waitText(recruiter, "HỢP LỆ");
  check("Verifier tự điền số hiệu", (await recruiter.$eval("#credential-no", (el) => el.value)) === "UIT-2026-HTTT-000001");
  check("Verifier nhận salt từ link", (await bodyText(recruiter)).includes("Đã có salt từ link chia sẻ của ứng viên"));
  await recruiter.waitForFunction(() => !location.hash, { timeout: 5000, polling: 200 });
  check("Đọc xong thì xóa #s khỏi thanh địa chỉ", !recruiter.url().includes("#") && recruiter.url().includes("?no="));
  await waitText(recruiter, "Ví ứng viên đang nắm giữ SBT của bằng này");
  check("checkOwnership tự chạy với ví trong link", true);
  await typeInto(recruiter, "#pdc-cccd", "079205001234");
  await typeInto(recruiter, "#pdc-gpa", "3.45");
  await clickByText(recruiter, "button", "Đối chiếu");
  await recruiter.waitForFunction(
    () => [...document.querySelectorAll(".kv .badge")].filter((b) => b.innerText === "Khớp").length === 2,
    { timeout: 5000, polling: 200 },
  );
  check("Đối chiếu CCCD + GPA → Khớp", true);
  check("Verifier không tràn ngang", (await recruiter.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  await shot(recruiter, "verifier-dien-thoai.png");

  // 6. Portfolio trên điện thoại · ví trống · không có MetaMask
  const mobile = await openPage(browser, { account: STUDENT, viewport: { width: 390, height: 844 }, errors });
  await mobile.goto(`${baseUrl}/portfolio`, { waitUntil: "networkidle0" });
  await waitText(mobile, "Chứng chỉ của bạn");
  check("Portfolio không tràn ngang trên điện thoại", (await mobile.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  const empty = await openPage(browser, { account: EMPTY, errors });
  await empty.goto(`${baseUrl}/portfolio`, { waitUntil: "networkidle0" });
  await waitText(empty, "Ví này chưa có chứng chỉ nào");
  check("Ví trống → hiện địa chỉ để gửi cho đơn vị cấp", (await bodyText(empty)).includes(EMPTY));
  const noWallet = await openPage(browser, { errors });
  await noWallet.goto(`${baseUrl}/portfolio`, { waitUntil: "networkidle0" });
  await waitText(noWallet, "Cần tiện ích MetaMask", 8000);
  check("Không có MetaMask → hướng dẫn cài", true);

  for (const p of [page, recruiter, mobile, empty, noWallet]) await p.close();
  return results;
}
