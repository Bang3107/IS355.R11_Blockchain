# 12 · Chuẩn bị và thứ tự quay video demo (Sepolia)

> Lập ngày 27/11/2026 · Dùng cùng các kịch bản: TC1 [bang-slide-va-kich-ban-video.md](bao-cao/bang-slide-va-kich-ban-video.md) · TC2 [tc2-slide-va-kich-ban-video.md](bao-cao/tc2-slide-va-kich-ban-video.md) · TC3 [bao-slide-va-kich-ban-video.md](bao-cao/bao-slide-va-kich-ban-video.md) · TC4 [vu-slide-va-kich-ban-video.md](bao-cao/vu-slide-va-kich-ban-video.md) · Kịch bản tổng: [docs/06](06-kich-ban-demo.md).

## 1. Tình trạng trên Sepolia (kiểm tra 27/11/2026, block 12 222 034 — cột cuối cập nhật lúc 16:40)

| Mục | Hiện trạng | Cần làm |
| --- | --- | --- |
| Hợp đồng | `CredentialRegistry 0xc71D…eA72`, `CredentialSBT 0x569A…0B11` đã verify | — |
| Đơn vị phát hành | Chỉ có ví seed `0x6b00…fCa08` (“Trường ĐH CNTT (Seed)”, giữ SEED01/SEED02) | ✅ Đã định danh ví demo UIT `0x60e4…f4f7` và Công ty ABC `0xa88C…55C7` |
| Chứng chỉ | 2: `UIT-2026-HTTT-SEED01` (hợp lệ), `UIT-2026-CC-SEED02` (đã thu hồi) | Phát hành `UIT-2026-HTTT-DEMO01` (bước 2.4) |
| Ví quản trị `0xe1fC…deFB` | Có `DEFAULT_ADMIN_ROLE`, **0 ETH** | ✅ Đã nhận 0,05 ETH (Google Cloud Faucet) |
| Bộ test case E2E | Script chạy được (local 31/31 đạt); `docs/10-test-case-e2e.md` chưa có | ✅ **31/31 đạt trên Sepolia**, 6 giao dịch thật ([docs/10](10-test-case-e2e.md)) |
| Bản online | Cấu hình Vercel/Render đã có (PR #14) nhưng địa chỉ thật chưa ghi vào [docs/11](11-trien-khai-online.md) | Xác nhận với Bảo hoặc tự deploy (bước 2.2) |

Giá gas Sepolia lúc kiểm tra rất thấp, nhưng có thể tăng đột ngột: mỗi ví gửi giao dịch nên có **≥ 0,02 ETH** (`issueCredential` ≈ 3 triệu gas, `addIssuer` ≈ 0,9 triệu gas — [mục 5.2](bao-cao/5.2-chi-phi-gas.md)).

## 2. Chuẩn bị một lần

### 2.1. Ví và ETH

Mỗi vai một **Chrome profile** riêng, mỗi profile một ví MetaMask, tất cả để mạng Sepolia:

| Profile | Ví | Cần ETH | Dùng ở |
| --- | --- | :---: | --- |
| Quản trị | `0xe1fC…deFB` (ví của Bằng) | ≥ 0,05 | Định danh đơn vị (TC1), chạy `e2e:sepolia` |
| UIT | Ví mới *(hoặc ví của Hương)* — sẽ là *Cơ sở giáo dục* | ≥ 0,02 | Phát hành, thu hồi (TC1, TC2, TC3) |
| Công ty ABC | Ví mới *(hoặc ví của Vũ)* — sẽ là *Doanh nghiệp* | ≥ 0,01 | Doanh nghiệp không cấp được bằng tốt nghiệp (TC1) |
| Sinh viên | Ví mới | 0 | Portfolio, NFT trong MetaMask (TC2, TC4) |
| Ví lạ | Ví mới, **không** định danh | 0 | Ví lạ bị chặn (TC1), upload bị 403 (TC3) |
| Trường thứ hai | Ví của Bảo — định danh **ngay trong video TC1** cảnh [2] | 0 | Demo thêm đơn vị (TC1) |

1. Xin Sepolia ETH cho ví quản trị từ faucet (VD Google Cloud Web3 Faucet), rồi từ MetaMask gửi 0,02 ETH sang ví UIT và 0,01 ETH sang ví ABC.
2. Không chụp/quay màn hình *Account details → Show private key* hay cụm từ khôi phục.

### 2.2. Bản online

1. Hỏi Bảo địa chỉ Vercel + Render đã deploy theo [docs/11](11-trien-khai-online.md). Chưa có thì tự làm theo docs/11 (khoảng 15 phút, dùng chính tài khoản GitHub sở hữu repo).
2. Kiểm tra theo bảng ở docs/11 §4 (trang chủ “OK — N chứng chỉ on-chain”, mở thẳng `/verify?no=UIT-2026-HTTT-SEED01` ra **HỢP LỆ**, điện thoại 4G mở được và bật được camera).
3. Ghi 2 địa chỉ vào README (mục Tiến độ) và docs/11.

**Dự phòng nếu chưa có bản online** — chạy trên máy nhưng vẫn trỏ Sepolia:

```bash
# frontend/.env.local
VITE_CHAIN_ID=11155111
VITE_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
VITE_BACKEND_URL=http://localhost:8000
VITE_IPFS_GATEWAY=<gateway Pinata của nhóm>/ipfs/

# backend/.env: RPC_URL=<RPC Sepolia>, CHAIN_ID=11155111, PINATA_JWT=<JWT>, CORS_ORIGINS=http://localhost:5173
cd backend && uvicorn app.main:app --reload     # terminal 1
cd frontend && npm run dev                      # terminal 2
```

Nếu `uvicorn` báo `[Errno 13] … forbidden by its access permissions`: Windows đang giữ cổng 8000 (xem `netsh interface ipv4 show excludedportrange protocol=tcp`) → chạy `uvicorn app.main:app --port 8765` và đặt `VITE_BACKEND_URL=http://localhost:8765` (gặp trên máy quay demo ngày 27/11).

Khi chạy local, điện thoại **không mở được** link `http://localhost…` trong mã QR: cảnh nhà tuyển dụng quay bằng Chrome trên máy tính ở chế độ điện thoại (DevTools → *Toggle device toolbar*), mở link bằng nút “Mở thử trong Verifier”. Link trong metadata NFT ghi theo địa chỉ trang lúc phát hành, nên ưu tiên phát hành trên bản online.

### 2.3. Định danh đơn vị (trang Quản trị, profile Quản trị)

| Ví | Tên | Loại | Website |
| --- | --- | --- | --- |
| UIT | Trường Đại học Công nghệ Thông tin – ĐHQG-HCM | Cơ sở giáo dục | `https://www.uit.edu.vn` |
| Công ty ABC | Công ty TNHH ABC (demo) | Doanh nghiệp | `https://abc.example` |

Không định danh ví “Trường thứ hai” lúc này — thao tác đó được quay ở video TC1.

### 2.4. Chứng chỉ dùng chung cho các video

Profile UIT → Issuer Portal phát hành cho ví Sinh viên: số hiệu `UIT-2026-HTTT-DEMO01`, họ tên *Nguyễn Văn A*, CCCD `079205001234`, ngành *Hệ thống thông tin*, trình độ *Kỹ sư*, GPA `3.45` thang 4, file `shared/demo/bang-tot-nghiep.pdf` + `bang-diem.pdf`. **Tải file JSON gói bí mật** và cất lại (dùng cho video TC3, TC4: salt, khóa bảng điểm). Chứng chỉ này **không thu hồi**.

### 2.5. Bộ test case trên Sepolia (minh chứng Tiêu chí 1)

```bash
cd blockchain
npx hardhat keystore set SEPOLIA_RPC_URL       # RPC Sepolia (Alchemy/Infura hoặc publicnode)
npx hardhat keystore set SEPOLIA_PRIVATE_KEY   # private key ví quản trị 0xe1fC…deFB — chỉ ví testnet
npm run e2e:sepolia                            # ghi docs/10-test-case-e2e.md, gửi 4–6 giao dịch
```

Script tự kiểm tra ví có quyền quản trị và đủ ETH trước khi gửi giao dịch nào. Sau mỗi giao dịch, script chờ RPC nhất quán (3 lần đọc liên tiếp đã qua block chứa giao dịch) rồi mới kiểm tra: RPC công cộng chia tải cho nhiều node, lần chạy đầu ngày 27/11 vì đọc phải node chậm nên chỉ đạt 23/31; sau khi thêm bước chờ thì đạt 31/31. Xong thì: điền `[X]/31` vào slide 7 và caption [6] của video TC1, thay Bảng 5.1 trong Word bằng bảng trong `docs/10`, mở PR thêm `docs/10-test-case-e2e.md`.

## 3. Thứ tự quay

Thứ tự này giữ đúng trạng thái chứng chỉ giữa các video (chứng chỉ bị thu hồi chỉ dùng ở cuối video của nó):

| # | Video | Chứng chỉ dùng | Ghi chú |
| --- | --- | --- | --- |
| 1 | Mở đầu (slide 1–3) | — | 20 giây, chỉ slide |
| 2 | TC1 — smart contract | SEED01 (số hiệu trùng) | Thêm “Trường thứ hai”; sau `e2e:sepolia` để có số liệu cảnh [6] |
| 3 | TC2 — DApp | **DEMO02** (phát hành mới, thu hồi ở cuối) | Kịch bản TC2 |
| 4 | TC3 — IPFS | DEMO01 (retrieve, bảng điểm) + một số hiệu mới cho cảnh upload | `demo_rbac.py --backend <địa chỉ Render>` cho cảnh 401/403 |
| 5 | TC4 — Token, Web3.py | DEMO01 trong ví Sinh viên *(hoặc SEED01 nếu Vũ tự quay bằng ví `0x6b00…`)* | CLI: `--holder <ví Sinh viên> --cccd 079205001234 --gpa 3.45/4 --salt <salt trong gói DEMO01>` |
| 6 | Kết luận (slide 24–25) | — | — |

## 4. Hậu kỳ và kiểm tra trước khi nộp

1. Mỗi đoạn video gắn phụ đề cứng (ffmpeg, lệnh trong từng kịch bản; file `.srt` ở thư mục `video/` của báo cáo) — **rubric yêu cầu video có caption**.
2. Xem lại toàn bộ video: không lộ private key, cụm từ khôi phục, JWT Pinata, file `.env`.
3. Ghép theo thứ tự ở mục 3; tổng khoảng 12–15 phút.
4. Tổng duyệt trước buổi báo cáo: mở `/api/health` của backend trước 5 phút, kiểm tra ETH các ví, chọn sẵn một số hiệu chưa dùng (`UIT-2026-HTTT-DEMO03`) để demo trực tiếp, mở sẵn video dự phòng.
