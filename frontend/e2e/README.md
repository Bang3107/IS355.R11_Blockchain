# frontend/e2e — kiểm thử trên trình duyệt

Chạy đúng các cảnh của video demo trên **Edge/Chrome không giao diện** (Puppeteer), với Hardhat local, ví MetaMask giả lập theo EIP-1193 (chuyển mọi yêu cầu ký tới tài khoản thử nghiệm của Hardhat) và một backend IPFS giả lập (không gọi Pinata). Không chạy trong CI vì cần Hardhat node; chạy tay trước buổi demo hoặc sau khi sửa giao diện.

```bash
# terminal 1 — blockchain local + dữ liệu mẫu
cd blockchain && npm run node
# terminal 2
cd blockchain && npm run deploy:local && npm run seed:local
cd ../frontend
npm i --no-save puppeteer-core@24   # cài tạm, không ghi vào package.json
npm run e2e:browser                 # ≈ 1 phút, in PASS/FAIL từng kiểm tra + thư mục ảnh chụp
```

| File | Việc |
| --- | --- |
| `run.mjs` | Bật backend IPFS giả lập (cổng 8787) và Vite (cổng 5174, trỏ Hardhat), mở trình duyệt, chạy 2 kịch bản, tổng kết |
| `portfolio-flow.mjs` | User Portfolio trên dữ liệu seed: đọc chứng chỉ, nhập gói bí mật (đúng / sai / nhầm link), link + QR, `wallet_watchAsset`; Verifier mở từ link (tự điền, nhận salt, xóa `#`, `checkOwnership`, CCCD/GPA); bố cục điện thoại; ví trống; không có MetaMask |
| `full-demo-flow.mjs` | Trọn vòng: phát hành có bảng điểm → Portfolio giải mã bảng điểm, tạo link → Verifier trên điện thoại (Retrieve, file bị sửa, CCCD/GPA, sở hữu SBT) → thu hồi → ĐÃ THU HỒI; doanh nghiệp không có loại “Bằng tốt nghiệp” |
| `helpers.mjs` | Ví giả lập, mở trang, chờ chữ, bấm theo nhãn |
| `mock-ipfs-backend.mjs` | `/api/ipfs/file`, `/api/ipfs/json` (đòi header chữ ký ví như backend thật), `/ipfs/<cid>` |

Biến môi trường: `BROWSER_PATH` (đường dẫn trình duyệt nếu không tự tìm thấy), `E2E_OUT_DIR` (thư mục ảnh chụp), `E2E_VITE_PORT`, `E2E_MOCK_PORT`. Kết quả ngày 27/11/2026: **45/45 kiểm tra đạt**.
