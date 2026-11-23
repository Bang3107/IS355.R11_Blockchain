# 05 · Kế hoạch triển khai & phân công

**Thời gian:** 6 tuần, **19/10/2026 → 29/11/2026** (mục tiêu nộp sớm 27/11 để dự phòng) · **Nhóm trưởng:** Phạm Bằng

## 1. Hiện trạng tại thời điểm lập kế hoạch (19/10/2026)

| Phần | Trạng thái |
| --- | --- |
| Smart contract `CredentialRegistry` + `CredentialSBT` | ✅ Hoàn chỉnh — 32 test, coverage 100% |
| Script deploy / seed / verify / export ABI | ✅ Chạy được trên node local |
| Frontend (React) | 🟡 Khung: cấu hình, định tuyến, đọc hợp đồng, trang chủ xong; 4 trang nghiệp vụ + thư viện còn TODO |
| Backend (FastAPI + Web3.py) | 🟡 Khung: app, cấu hình, kết nối hợp đồng, validate metadata xong; Pinata + nghiệp vụ Web3.py còn TODO |
| Lược đồ metadata IPFS | ✅ JSON Schema + ví dụ + test |
| Tài liệu phân tích, thiết kế, kế hoạch | ✅ `docs/01` → `docs/08` |
| CI GitHub Actions | ✅ Test contract, build/lint/test frontend, test backend |

Việc còn lại được đánh dấu trong code bằng `TODO(bang)`, `TODO(vu)`, `TODO(huong)`, `TODO(bao)` — tìm `TODO(` trong VS Code để xem.

## 2. Phân công vai trò

Mỗi thành viên **sở hữu một tiêu chí** của rubric (10 điểm), chịu trách nhiệm từ code tới chương báo cáo tương ứng.

| Thành viên | Vai trò | Sở hữu | Thư mục / file chính | Chương báo cáo |
| --- | --- | --- | --- | --- |
| **Phạm Bằng** | Nhóm trưởng · TC1 | Smart contract lõi, kiến trúc, tích hợp, review PR, trang Quản trị | `blockchain/contracts/CredentialRegistry.sol`, `frontend/src/pages/AdminPage.tsx` | 1, 2.1, 3.1, 3.2, 4.1, 5.3, 6 (cùng Bảo), 7, phụ lục C; ghép báo cáo |
| **Thái Văn Vũ** | TC4 · Web3.py | Soulbound Token, deploy Sepolia, Etherscan, gas, Web3.py API + CLI, `checkOwnership` trên giao diện | `blockchain/contracts/CredentialSBT.sol`, `blockchain/scripts/`, `backend/app/services/chain.py`, `hashing.py`, `scripts/verify_cli.py` | 2.3, 3.2 (phần SBT), 4.4, 4.5, 5.1, 5.2, phụ lục A |
| **Nguyễn Lan Hương** | TC2 · Frontend | Kết nối MetaMask, Issuer Portal, User Portfolio, Verifier Tool, QR, UI/UX | `frontend/src/pages/`, `lib/wallet.ts`, `lib/share.ts` | 2.4, 3.4, 4.2, phụ lục B |
| **Nguyễn Gia Bảo** | TC3 · IPFS | Pinata, metadata, băm/mã hóa dữ liệu, Retrieve + kiểm tra toàn vẹn | `backend/app/services/pinata.py`, `frontend/src/lib/crypto.ts`, `ipfs.ts`, `metadata.ts`, `shared/` | 2.2, 3.3, 4.3, 5.4, 6 (cùng Bằng) |

Khối lượng ước tính: mỗi người ~35–45 giờ trong 6 tuần. Frontend nhiều việc nhất → trang Quản trị giao cho Bằng, phần mã hóa/IPFS phía frontend giao cho Bảo, `checkOwnership` trên Verifier giao cho Vũ.

## 3. Mốc (milestone)

| Mốc | Ngày | Tiêu chí hoàn thành |
| --- | --- | --- |
| **M0** Khung dự án | T2 19/10 | Repo, contract hoàn chỉnh + test, khung app, tài liệu ✅ |
| **M1** Môi trường & nền tảng | CN 25/10 | 4 máy chạy được local · contract trên Sepolia + verified · kết nối ví được · upload IPFS qua backend được |
| **M2** MVP end-to-end (local) | CN 08/11 | Phát hành → SBT vào ví → Portfolio thấy → Verifier xác thực “Hợp lệ” → thu hồi → “Đã thu hồi” |
| **M3** Feature freeze | CN 15/11 | Toàn bộ tính năng chạy trên Sepolia, test case E2E đạt; sau mốc này chỉ sửa lỗi |
| **M4** Bản nháp báo cáo | CN 22/11 | Đủ các chương, có phân tích chi phí; video demo bản nháp |
| **M5** Nộp bài | CN 29/11 | Báo cáo, slide, video, tag `v1.0.0` (mục tiêu xong 27/11) |

```mermaid
gantt
    title Kế hoạch 6 tuần · 19/10 – 29/11/2026
    dateFormat YYYY-MM-DD
    axisFormat %d/%m
    section Mốc
    M1 Môi trường + Sepolia          :milestone, 2026-10-25, 0d
    M2 MVP local                      :milestone, 2026-11-08, 0d
    M3 Feature freeze                 :milestone, 2026-11-15, 0d
    M4 Nháp báo cáo + video           :milestone, 2026-11-22, 0d
    M5 Nộp bài                        :milestone, 2026-11-29, 0d
    section Bằng · TC1
    Kickoff, board, hỗ trợ setup      :2026-10-19, 7d
    Tích hợp phát hành + Quản trị     :2026-10-26, 7d
    Tích hợp E2E + review             :2026-11-02, 7d
    Test case E2E + freeze            :2026-11-09, 7d
    Báo cáo + phân tích chi phí       :2026-11-16, 7d
    Ghép báo cáo, nộp                 :2026-11-23, 7d
    section Vũ · TC4
    Sepolia + deploy + verify         :2026-10-19, 7d
    Web3.py API + CLI                 :2026-10-26, 7d
    checkOwnership UI + NFT MetaMask  :2026-11-02, 7d
    Gas thực tế + seed Sepolia        :2026-11-09, 7d
    Chương kiểm thử                   :2026-11-16, 7d
    Slide, tổng duyệt                 :2026-11-23, 7d
    section Hương · TC2
    Wireframe + kết nối ví            :2026-10-19, 7d
    Issuer Portal form                :2026-10-26, 7d
    Portfolio + Verifier              :2026-11-02, 7d
    Hoàn thiện UI                     :2026-11-09, 7d
    Báo cáo + video demo              :2026-11-16, 7d
    Slide, tổng duyệt                 :2026-11-23, 7d
    section Bảo · TC3
    Pinata + upload API               :2026-10-19, 7d
    crypto + metadata + ipfs          :2026-10-26, 7d
    Retrieve + giải mã + đối chiếu    :2026-11-02, 7d
    Rà soát riêng tư + deploy online  :2026-11-09, 7d
    Báo cáo + chi phí                 :2026-11-16, 7d
    Slide, tổng duyệt                 :2026-11-23, 7d
```

## 4. Công việc chi tiết theo tuần

Mã việc: **PB** Phạm Bằng · **TV** Thái Văn Vũ · **LH** Lan Hương · **GB** Gia Bảo · **ALL** cả nhóm. Mỗi mã nên thành 1 GitHub Issue (label `tc1`…`tc4`, `docs`, `report`; milestone M1…M5).

### Tuần 1 · 19/10 → 25/10 · Khởi động & môi trường → M1

| Mã | Việc | Kết quả cần có |
| --- | --- | --- |
| ALL-1 | Cài Node 22, Python 3.12, Git, VS Code (extension gợi ý), MetaMask; chạy local theo README: node → deploy → seed → frontend → backend; đọc `docs/01`–`04` | Trang chủ hiện “Kết nối hợp đồng: OK — 2 chứng chỉ” |
| PB-1 | Họp kickoff: giới thiệu kiến trúc + contract, thống nhất quy ước ([CONTRIBUTING](../CONTRIBUTING.md)) | Biên bản ngắn trên Zalo |
| PB-2 | Mời thành viên làm collaborator, bật branch protection `main` (bắt buộc PR + CI xanh), tạo GitHub Project + issues theo bảng này | Board có đủ việc tuần 1–3 |
| PB-3 | Hỗ trợ setup từng máy; ghi lỗi hay gặp vào mục FAQ ở cuối file này | — |
| TV-1 | Đọc hiểu `CredentialSBT` + test; chạy `npm run test:gas`, `npm run coverage` | Hiểu & giải thích được cơ chế soulbound |
| TV-2 | Chuẩn bị Sepolia: RPC (Alchemy/Infura), ví deploy riêng, xin faucet cho cả 4 ví, Etherscan API key | Mỗi ví ≥ 0,05 Sepolia ETH |
| TV-3 | `npm run deploy:sepolia` + `npm run verify:sepolia`; PR cập nhật `deployments.json` (chainId 11155111) | Contract có dấu ✓ trên Etherscan |
| LH-1 | Wireframe Issuer Portal, Portfolio, Verifier, Quản trị (Figma hoặc giấy) | Lead duyệt |
| LH-2 | `lib/wallet.ts`: `connectWallet`, `ensureExpectedChain`, `useWallet` + Context; nút “Kết nối ví” trên Layout | Kết nối/đổi mạng/đổi tài khoản cập nhật đúng |
| GB-1 | Tài khoản Pinata, JWT scope `org:files:write`, dedicated gateway; gửi JWT riêng cho người cần (không qua repo) | `backend/.env` có JWT |
| GB-2 | `PinataClient.upload_file` / `upload_json` + giới hạn kích thước/loại file; bỏ skip test Pinata | `POST /api/ipfs/file` trả về CID mở được qua gateway |

### Tuần 2 · 26/10 → 01/11 · Luồng phát hành

| Mã | Việc | Kết quả cần có |
| --- | --- | --- |
| LH-3 | Issuer Portal: form + validate (`isAddress`, số hiệu chưa dùng, chuẩn hóa số hiệu), chọn loại theo `ALLOWED_CREDENTIAL_TYPES` | Form báo lỗi rõ ràng |
| GB-3 | `lib/crypto.ts`: salt, `hashPersonalField`, `sha256File`, `encryptFile`/`decryptFile`; bỏ `.skip` trong `crypto.test.ts` | `npm test` xanh, khớp test vector |
| GB-4 | `lib/ipfs.ts` + `lib/metadata.ts` (`buildCredentialMetadata`) | Metadata qua được validate của backend |
| PB-4 | Tích hợp nút “Ký xác nhận”: form → crypto → IPFS → `issueCredential` → hiển thị tx (cùng LH, GB) | Phát hành thật được từ giao diện |
| PB-5 | Trang Quản trị: thêm/gỡ issuer, danh sách issuer | Demo được ràng buộc phân quyền |
| TV-4 | `services/hashing.py`, `services/chain.py` (`verify_credential`, `list_holder_credentials`, `check_ownership`); bỏ skip test | `GET /api/credentials/{no}/verify` trả 200 |
| TV-5 | `scripts/verify_cli.py` | CLI in kết quả, exit code 0/1 |

### Tuần 3 · 02/11 → 08/11 · Portfolio & Verifier → M2

| Mã | Việc | Kết quả cần có |
| --- | --- | --- |
| LH-4 | Issuer Portal: hiển thị gói bí mật (QR + tải JSON); tab “Đã phát hành” + thu hồi có lý do | Thu hồi xong Verifier báo “Đã thu hồi” |
| LH-5 | User Portfolio: danh sách + chi tiết, nhập gói bí mật, link/QR chia sẻ (`lib/share.ts`) | Quét QR bằng điện thoại mở đúng Verifier |
| LH-6 | Verifier Tool: nhập/quét QR, kết quả lớn rõ, thông tin issuer, cảnh báo issuer đã bị gỡ | Hoạt động không cần ví |
| GB-5 | Retrieve: tải file theo `documentCID` + so SHA-256; kéo-thả PDF; giải mã bảng điểm; đối chiếu CCCD/GPA | Sửa 1 byte PDF → báo “Không khớp” |
| TV-6 | `checkOwnership` trên Verifier; NFT hiển thị trong MetaMask (ảnh, thuộc tính); hướng dẫn “Thêm NFT” | Ảnh chụp NFT trong MetaMask |
| PB-6 | Tích hợp E2E trên local, phân loại lỗi, review PR; **demo nội bộ M2** (CN 08/11) | Chạy trọn kịch bản `docs/06` trên local |

### Tuần 4 · 09/11 → 15/11 · Sepolia, kiểm thử, hoàn thiện → M3

| Mã | Việc | Kết quả cần có |
| --- | --- | --- |
| PB-7 | Viết bộ test case E2E (bảng: bước, kết quả mong đợi, kết quả thực tế) + điều phối kiểm thử chéo; quản lý feature freeze | ≥ 20 test case, ghi kết quả |
| TV-7 | Deploy lại Sepolia nếu contract đổi; seed dữ liệu demo trên Sepolia; lấy gas/phí thực tế từ receipt; (tùy chọn) chạy Slither | Bảng số liệu cho chương 5–6 |
| LH-7 | Hoàn thiện UI: responsive (Verifier trên điện thoại), trạng thái loading/lỗi, dịch custom error sang tiếng Việt | Không còn `TodoChecklist` trên trang |
| GB-6 | Rà soát quyền riêng tư (metadata, link, log backend); (tùy chọn) deploy frontend lên Vercel/Netlify + backend lên Render | Checklist riêng tư đạt |
| ALL-2 | Kiểm thử chéo trên Sepolia theo test case, sửa lỗi | Không còn lỗi nghiêm trọng |

> **Từ 22/11:** lịch tuần 5–6 bên dưới được thay bằng [docs/09 · Lộ trình hoàn thành](09-lo-trinh-hoan-thanh.md) (chia lại việc theo rubric của giảng viên, mỗi người làm độc lập).

### Tuần 5 · 16/11 → 22/11 · Báo cáo & video → M4

| Mã | Việc | Kết quả cần có |
| --- | --- | --- |
| ALL-3 | Mỗi người viết chương của mình theo [đề cương](08-de-cuong-bao-cao.md), kèm ảnh chụp màn hình | Bản nháp đủ chương |
| PB-8 + GB-7 | Chương 6: phân tích chi phí & thời gian so với background check truyền thống ([docs/07](07-phan-tich-chi-phi.md)), số liệu có nguồn | Bảng so sánh có trích dẫn |
| TV-8 | Chương 5: kết quả test, coverage, gas; phụ lục deploy Sepolia | — |
| LH-8 | Quay video demo bản nháp theo [kịch bản](06-kich-ban-demo.md) (cùng PB) | Video ≤ 10 phút |
| — | Code: **chỉ sửa lỗi**, không thêm tính năng | — |

### Tuần 6 · 23/11 → 29/11 · Hoàn thiện & nộp → M5

| Mã | Việc | Kết quả cần có |
| --- | --- | --- |
| PB-9 | Ghép, định dạng báo cáo, tài liệu tham khảo, bảng đóng góp; cập nhật README (trạng thái, link Etherscan, link demo) | Bản cuối PDF + Word |
| ALL-4 | Slide (mỗi người phần mình), tổng duyệt demo 2 lần (Sepolia + local dự phòng) | Thuyết trình đúng giờ |
| PB-10 | Tag `v1.0.0` + GitHub Release; nộp bài | Nộp trước 27/11 |

## 5. Cách làm việc

- **Họp tuần:** tối Chủ nhật, 30 phút, online — mỗi người demo việc đã xong, chốt việc tuần sau, cập nhật board.
- **Cập nhật hằng ngày (không cần họp):** nhắn Zalo nhóm 3 dòng *Hôm qua làm gì · Hôm nay làm gì · Đang vướng gì*.
- **Vướng quá 1 buổi** → nhắn Lead ngay để pair, không ôm việc.
- **Git:** nhánh `feat/<tc>-<mô-tả>` → Pull Request → CI xanh + 1 người review → merge. Chi tiết: [CONTRIBUTING.md](../CONTRIBUTING.md).
- **Commit bằng tài khoản GitHub cá nhân** của chính mình để lịch sử đóng góp phản ánh đúng người làm.

### Định nghĩa “Xong” (Definition of Done)

- [ ] Chạy đúng trên local; tính năng có giao dịch đã thử trên Sepolia (từ M3).
- [ ] Có test cho phần logic (contract, `crypto.ts`, service backend); CI xanh.
- [ ] Đã xóa `TODO(...)` / `todo()` / `@pytest.mark.skip` tương ứng.
- [ ] Không có bí mật trong diff; README/docs cập nhật nếu đổi cách dùng.
- [ ] Có ảnh chụp màn hình để đưa vào báo cáo (với phần giao diện).

## 6. Rủi ro & phương án

| Rủi ro | Phòng ngừa | Nếu xảy ra |
| --- | --- | --- |
| Faucet Sepolia khó xin / hết ETH | Xin ngay tuần 1 cho cả 4 ví, dồn về ví deploy | Demo trên Hardhat local (đã có seed) |
| Pinata lỗi / vượt giới hạn gói miễn phí | Upload thử sớm, file demo nhỏ | Gateway dự phòng `ipfs.io`; dùng file đã pin sẵn |
| Thành viên chưa quen React / Solidity / Web3.py | TODO ghi rõ đặc tả, test đặc tả có sẵn, pair với Lead | Lead nhận bớt việc, cắt tính năng phụ |
| Frontend trễ (khối lượng lớn nhất) | Đã chia bớt sang Bằng, Bảo, Vũ; tuần 3 ưu tiên luồng chính Issue → Verify | Bỏ quét QR bằng camera / kéo-thả PDF (giữ nhập mã) |
| Lộ secret trên repo public | `.gitignore`, review PR, `.env.example` | Thu hồi key ngay, tạo key mới, báo cả nhóm |
| Xung đột merge | Mỗi người sở hữu thư mục riêng, PR nhỏ, `git pull` thường xuyên | Lead hỗ trợ giải quyết |
| MetaMask lỗi nonce sau khi reset node | Hướng dẫn trong `blockchain/README.md` | *Settings → Advanced → Clear activity tab data* |
| Mất mạng / RPC lỗi khi demo | Video demo dự phòng | Chạy local |

## 7. Checklist nộp bài

- [ ] Mã nguồn trên GitHub, tag `v1.0.0`, CI xanh, README đầy đủ.
- [ ] Contract trên Sepolia đã verify, link Etherscan trong README.
- [ ] Báo cáo theo [đề cương](08-de-cuong-bao-cao.md), có chương phân tích chi phí.
- [ ] Slide thuyết trình.
- [ ] Video demo.
- [ ] Bảng phân công & mức độ đóng góp từng thành viên.

## 8. FAQ cài đặt

Lead bổ sung các lỗi thường gặp khi cài đặt trong tuần 1 vào mục này.
