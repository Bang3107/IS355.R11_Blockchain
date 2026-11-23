# 09 · Lộ trình hoàn thành theo rubric (22/11 → 29/11/2026)

> Lập ngày 21/11/2026 · Nhóm trưởng: Phạm Bằng · **Thay cho lịch tuần 5–6 trong [docs/05](05-ke-hoach-trien-khai.md).**
> Tình trạng chung: README › [Tiến độ](../README.md#tiendo). Mỗi người đọc mục 1, 2 rồi đọc **phần của mình ở mục 5**.

## 1. Đối chiếu rubric của giảng viên

✅ đạt · ⚠️ có nhưng còn thiếu minh chứng / trình bày · ❌ chưa có

| Tiêu chí (10 điểm mỗi tiêu chí) | Yêu cầu trong rubric | Nhóm đang có | | Cần làm (người làm) |
| --- | --- | --- | :---: | --- |
| **1. Smart contract** | Tối thiểu 3 nghiệp vụ chính | `issueCredential`, `verifyCredential`, `revokeCredential`, `addIssuer` / `removeIssuer` | ✅ | — |
| | Ít nhất 2 ràng buộc logic, **trình bày kỹ thuật thực hiện ràng buộc** | Phân quyền (AccessControl + `ISSUER_ROLE`), số hiệu duy nhất, loại đơn vị ↔ loại chứng chỉ, hạn dùng, chỉ đơn vị cấp mới thu hồi, bắt buộc lý do | ⚠️ | Viết rõ kỹ thuật từng ràng buộc trong báo cáo và slide (Bằng) |
| | Triển khai và **kiểm thử thành công trên testnet** | Deploy + verify Sepolia 16/11, seed dữ liệu và đo gas thật ([#6](https://github.com/Bang3107/IS355.R11_Blockchain/pull/6), [#8](https://github.com/Bang3107/IS355.R11_Blockchain/pull/8)) | ⚠️ | Bộ test case chạy trên Sepolia, kèm link giao dịch (Bằng) |
| | Minh họa, giải thích các chức năng | Tài liệu [docs/03](03-thiet-ke-smart-contract.md) | ⚠️ | Minh họa từng hàm trong báo cáo, slide, video (Bằng) |
| **2. DApp (Web3.py / Frontend)** | Tối thiểu 3 chức năng on-chain: gửi giao dịch, đọc dữ liệu, hiển thị trạng thái | Quản trị (gửi giao dịch), Verifier (đọc + trạng thái), Issuer Portal (phát hành, thu hồi — [#9](https://github.com/Bang3107/IS355.R11_Blockchain/pull/9) chờ merge), API + CLI Web3.py | ✅ | Merge #9 (Bằng); User Portfolio (Hương) |
| | **Tối đa 1 lỗi giao dịch trong demo** | Issuer Portal kiểm tra trước khi ký (số hiệu trùng, sai loại, ngày hết hạn) | ⚠️ | Web chạy online ổn định, ví đủ ETH, tổng duyệt 2 lần (cả nhóm) |
| | Mã hóa dữ liệu nhạy cảm (RSA, AES…) | Bảng điểm mã hóa **AES-GCM-256**; CCCD/GPA băm keccak256 có salt | ✅ | Trình bày rõ trong báo cáo (Hương, Bảo) |
| **3. IPFS** | Tối thiểu 3 loại dữ liệu | File bằng PDF/ảnh, bảng điểm đã mã hóa, metadata JSON | ✅ | — |
| | Tối thiểu 2 thao tác: upload + retrieve | Upload qua backend → Pinata; Verifier tải file gốc theo CID và so SHA-256 | ✅ | — |
| | **Kiểm soát truy cập tài nguyên theo RBAC** | Vai trò on-chain chỉ kiểm soát ghi chứng chỉ; **API upload IPFS chưa kiểm tra vai trò — ai cũng gọi được** | ❌ | Chỉ ví có `ISSUER_ROLE` mới upload được + bảng ma trận quyền (Bảo) |
| | Demo truy xuất thành công | Verifier: tải bằng gốc, kiểm tra toàn vẹn, giải mã bảng điểm | ✅ | Quay đoạn demo (Bảo) |
| **4. Token** | Tối thiểu 1 token ERC-20 hoặc NFT | `CredentialSBT` (ERC-721 + ERC-5192) trên Sepolia | ✅ | — |
| | Tối thiểu 2 nghiệp vụ dùng token | Cấp (mint khi phát hành), xác thực sở hữu (`checkOwnership`), chặn chuyển nhượng | ✅ | Demo chuyển nhượng bị chặn (Vũ) |
| | Có kiểm thử hoặc demo giao dịch | Unit test coverage 100% | ⚠️ | Ảnh NFT trong MetaMask + giao dịch trên Sepolia (Vũ) |
| **5. Báo cáo & thuyết trình** | Không lỗi chính tả · số slide, số trang · caption hình/bảng · **bảng chữ viết tắt** · tài liệu tham khảo · chữ slide > 18, Word > 14 · nền/chữ tương phản · **video demo phải có caption** | Đề cương [docs/08](08-de-cuong-bao-cao.md); báo cáo, slide, video chưa làm | ❌ | Theo quy chuẩn ở mục 6 (cả nhóm; Bằng ghép) |

**Kết luận:** hướng làm khớp rubric ở tiêu chí 1, 2, 4 và phần lớn tiêu chí 3. Để không mất điểm còn 4 việc: (1) RBAC cho tài nguyên IPFS, (2) minh chứng kiểm thử trên testnet và trình bày kỹ thuật ràng buộc, (3) demo không quá 1 lỗi giao dịch, (4) quy chuẩn trình bày của báo cáo, slide, video.

## 2. Đầu ra cuối cùng và cách demo

**Nộp:** mã nguồn trên GitHub (tag `v1.0.0` + Release, CI xanh, README đầy đủ) · hợp đồng trên Sepolia đã verify (xong) · báo cáo Word + PDF có chương phân tích chi phí · slide · video demo có caption · bảng phân công và mức đóng góp.

**Demo khi báo cáo — chạy online, không chạy trên máy từng người:**

- Hợp đồng trên **Sepolia** (giảng viên kiểm tra được trên Etherscan), file trên **Pinata/IPFS** thật.
- Web **deploy online**: frontend trên Vercel/Netlify, backend trên Render, cùng trỏ Sepolia. Ai cũng mở được bằng link, kể cả điện thoại nhà tuyển dụng khi quét QR. Link trong NFT lấy theo địa chỉ trang lúc phát hành, nên mọi lần phát hành để demo đều làm trên bản online.
- Vai: mỗi vai một profile Chrome có ví MetaMask riêng, nhà tuyển dụng dùng điện thoại (không cần ví).
- Dự phòng: video đã ghép sẵn và bản chạy local (Hardhat node + `deploy:local` + `seed:local`).

## 3. Nguyên tắc chia việc

- **Mỗi người sở hữu trọn một tiêu chí:** code → kiểm thử → ảnh minh chứng → chương báo cáo → slide → đoạn video có caption. Làm xong phần mình là xong, không phải chờ người khác.
- Thứ dùng chung đã có sẵn trên `main`: hợp đồng trên Sepolia, thư viện frontend, backend. Hai việc mở đầu ngày 22/11 do Bằng làm (merge #9, định danh ví demo), không chặn ai lâu hơn một buổi.
- Việc có code: nhánh riêng → PR vào `main` → CI xanh + 1 người duyệt. **Ai rảnh thì duyệt**, không chờ một người cụ thể.
- Bản online tự cập nhật khi `main` thay đổi. Nếu bản online chưa sẵn sàng thì quay trên local trước, không ngồi chờ.
- Ảnh, chương, slide, video: mỗi người nộp vào **thư mục chung của nhóm** theo mục 6. Bằng chỉ ghép, không viết thay.

## 4. Lịch

| Ngày | Mốc |
| --- | --- |
| CN 22/11 | Bằng merge #9 và định danh ví demo trên Sepolia; Bảo deploy online; mọi người bắt đầu phần mình |
| T4 25/11 | **Xong code**, sau mốc này chỉ sửa lỗi |
| T5 26/11 | Xong chương báo cáo, slide, đoạn video của từng người (nộp vào thư mục chung) |
| T6 27/11 | Bằng ghép báo cáo, slide, video; mỗi người soát chính tả phần mình trên bản ghép |
| T7 28/11 | Tổng duyệt 2 lần (online + local dự phòng), sửa lỗi cuối, tag `v1.0.0` |
| CN 29/11 | Nộp bài |

## 5. Việc từng người

### Phạm Bằng — Tiêu chí 1 (smart contract) + tổng hợp

- [ ] **Mở đầu (CN 22/11)**
  - Merge [#9](https://github.com/Bang3107/IS355.R11_Blockchain/pull/9) Issuer Portal (nhờ bất kỳ ai duyệt).
  - Ở trang Quản trị trên Sepolia, định danh ví demo: Hương = trường UIT (*Cơ sở giáo dục*), Vũ = Công ty ABC (*Doanh nghiệp*), Bảo = trường thứ hai (để demo RBAC). Mỗi người gửi địa chỉ ví vào nhóm.
- [ ] **Bộ test case trên Sepolia (T3 24/11)** — minh chứng “kiểm thử thành công trên testnet”
  - Tối thiểu 20 test case cho các nghiệp vụ và ràng buộc: phát hành, xác thực, thu hồi, ví lạ, đơn vị đã bị gỡ quyền, trùng số hiệu, sai loại, hết hạn, thiếu lý do thu hồi.
  - Mỗi dòng: bước, kết quả mong đợi, kết quả thực tế, link giao dịch Etherscan (ca bị chặn trước khi gửi thì chụp thông báo lỗi). Lưu ở `docs/10-test-case-e2e.md`.
- [ ] **Báo cáo (T5 26/11):** chương 1, 2.1, 3.1, 3.2 (phần `CredentialRegistry`), 4.1, 5.3, 7, phụ lục C.
  - Mục 3.2 viết rõ kỹ thuật từng ràng buộc: `AccessControl` + `ISSUER_ROLE`, modifier `onlyTrustedIssuer`, `mapping keccak256(số hiệu) ⇒ id`, `_isTypeAllowed`, kiểm tra hạn dùng, custom error.
  - Mục 4.1 minh họa từng hàm bằng đoạn code ngắn và ảnh tab *Read/Write Contract* trên Etherscan.
  - Lập **bảng chữ viết tắt** và **danh mục tài liệu tham khảo** chung (mọi người gửi mục của mình).
- [ ] **Slide + video (T5 26/11):** slide mở đầu, tiêu chí 1, kết luận. Đoạn video tiêu chí 1: thêm đơn vị ở trang Quản trị, ví lạ không phát hành được, trùng số hiệu bị chặn, xem hợp đồng và giao dịch trên Etherscan.
- [ ] **Ghép và nộp (27–29/11):** ghép báo cáo, slide, video; soát quy chuẩn mục 6; cập nhật README (link demo); tag `v1.0.0` + GitHub Release; nộp bài.

### Nguyễn Lan Hương — Tiêu chí 2 (DApp)

- [ ] **User Portfolio — LH-5 (T3 24/11, ưu tiên cao nhất)**
  - Kết nối ví → `getCredentialsByHolder()` → thẻ chứng chỉ: tên, loại, đơn vị cấp, ngày cấp, trạng thái (badge theo `CREDENTIAL_STATUS_LABEL`).
  - Chi tiết: metadata từ IPFS, link file bằng gốc, lý do nếu đã thu hồi; gắn `ImportSbtGuide` (thêm NFT vào MetaMask) và `TranscriptViewer` (xem bảng điểm).
  - Nhập **gói bí mật** bằng cách dán JSON, chọn file hoặc quét QR. Định dạng do Issuer Portal tạo: `{"version":1,"credentialNo":"…","salt":"0x…","transcriptKey":"…"}` (kiểu `SecretBundle` trong `lib/share.ts`). Lưu localStorage theo số hiệu.
  - Tạo link + QR chia sẻ cho nhà tuyển dụng, tùy chọn kèm hoặc không kèm salt và khóa. Bỏ `TodoChecklist` của trang.
- [ ] **`lib/share.ts` (T3 24/11):** làm `buildShareLink()` và `parseShareLink()` theo định dạng ghi trong file. Xong thì Verifier tự điền từ link/QR và nút “Kiểm tra trong Verifier” của Issuer Portal chạy luôn.
- [ ] **Đối chiếu CCCD/GPA trong Verifier (T4 25/11):** tự làm ngay tại chỗ `TODO(huong)` trong `VerifierPage`, không chờ component riêng. Nhập CCCD (và GPA) → `matchesPersonalHash()` trong `lib/crypto.ts` so với `citizenIdHash` / `gpaHash` on-chain → “Khớp” / “Không khớp”. Salt lấy từ link (`#s=`) hoặc nhập tay.
- [ ] **Hoàn thiện UI — LH-7 (T4 25/11):** Verifier và Portfolio dùng tốt trên điện thoại; có trạng thái đang tải và thông báo lỗi.
- [ ] **Báo cáo (T5 26/11):** chương 2.4, 3.4, 4.2, phụ lục B (hướng dẫn từng màn hình). Nêu rõ mã hóa AES-GCM cho bảng điểm và băm có salt cho CCCD/GPA (rubric tiêu chí 2).
- [ ] **Slide + video (T5 26/11):** slide tiêu chí 2. Đoạn video: phát hành ở Issuer Portal bằng ví UIT → Portfolio nhập gói bí mật → QR → điện thoại mở Verifier “Hợp lệ” → đối chiếu CCCD → thu hồi → “Đã thu hồi”.

### Nguyễn Gia Bảo — Tiêu chí 3 (IPFS) + deploy

- [ ] **Deploy online (CN 22/11 – T2 23/11)**
  - Frontend lên Vercel hoặc Netlify từ nhánh `main`: biến `VITE_CHAIN_ID=11155111`, `VITE_RPC_URL`, `VITE_BACKEND_URL` (địa chỉ Render), `VITE_IPFS_GATEWAY`. Thêm luật rewrite mọi đường dẫn về `index.html` để link `/verify?no=…` mở thẳng được.
  - Backend lên Render: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`; biến `RPC_URL` (Sepolia), `CHAIN_ID=11155111`, `PINATA_JWT` (**chỉ nhập trên Render, không commit**), `PINATA_GATEWAY`, `CORS_ORIGINS` = địa chỉ frontend. Gói miễn phí sẽ “ngủ” khi lâu không dùng → mở trước buổi demo vài phút.
  - Thử một vòng phát hành → xác thực trên bản online, gửi link vào nhóm và ghi vào README.
- [ ] **RBAC cho tài nguyên IPFS (T4 25/11) — mục đang ❌ trong rubric**
  - Backend: hai endpoint `POST /api/ipfs/file` và `/api/ipfs/json` chỉ nhận ví có `ISSUER_ROLE`. Client ký một thông điệp có thời gian bằng ví (`personal_sign`); backend khôi phục địa chỉ từ chữ ký, kiểm tra còn hạn (VD 5 phút), rồi gọi `isTrustedIssuer()` qua Web3.py (`services/chain.py`). Sai chữ ký → 401, không có vai trò → 403. Có test `pytest`.
  - Frontend: `lib/ipfs.ts` tự xin chữ ký qua MetaMask trước khi upload và gửi kèm header. Không cần sửa trang Issuer Portal vì `prepareIssuance()` đã gọi `uploadFile` / `uploadJson`.
  - Viết **ma trận quyền**, thêm vào [docs/04](04-ipfs-va-bao-mat-du-lieu.md) và báo cáo: Quản trị (định danh đơn vị), Đơn vị phát hành (upload, phát hành, thu hồi), Người học (giữ SBT, giữ gói bí mật → giải mã bảng điểm, chia sẻ), Nhà tuyển dụng / công khai (đọc on-chain, file bằng, metadata; bảng điểm chỉ đọc được khi có khóa).
- [ ] **File mẫu dữ liệu giả cho demo (T3 24/11):** `bang-tot-nghiep.pdf`, `bang-diem.pdf`, `xac-nhan-kinh-nghiem.pdf` và `bang-tot-nghiep-da-sua.pdf` (sửa 1 chữ). Để vào thư mục chung.
- [ ] **Rà soát quyền riêng tư — GB-6 (T4 25/11):** metadata, link chia sẻ, log backend không chứa CCCD, GPA, salt, khóa; viết checklist.
- [ ] **Báo cáo (T5 26/11):** chương 2.2, 3.3, 4.3 (upload, retrieve, ma trận RBAC), 5.4.
- [ ] **Slide + video (T5 26/11):** slide tiêu chí 3. Đoạn video: ví không có vai trò upload bị từ chối (403), ví đơn vị phát hành upload được; Verifier tải bằng gốc và so SHA-256; kéo thả bản PDF đã sửa → “Không khớp”; giải mã bảng điểm.

### Thái Văn Vũ — Tiêu chí 4 (token) + Web3.py + chương 6

- [ ] **Ví demo đủ ETH (CN 22/11):** mỗi ví demo có ít nhất 0,05 Sepolia ETH (faucet), tránh lỗi giao dịch khi demo.
- [ ] **Minh chứng token trên Sepolia (T3 24/11):** SBT hiện trong MetaMask (ảnh, thuộc tính) qua hướng dẫn “Thêm NFT”; thử chuyển NFT → bị chặn (`SoulboundTransferBlocked`); `checkOwnership` qua Verifier, REST API và CLI `verify_cli.py`; trang token trên Etherscan.
- [ ] **Chương 6 — phân tích chi phí và thời gian (T5 26/11, nhận thay PB-8 / GB-7):** hoàn thành các mục còn trống ở [docs/07 §7](07-phan-tich-chi-phi.md): giá gas mainnet và L2 + giá ETH (ghi ngày), phí chứng thực theo văn bản Bộ Tài chính, thời gian xác minh thực tế, lương giờ HR, bảng giá Pinata, điểm hòa vốn + biểu đồ chi phí tích lũy. Mọi số liệu có nguồn.
- [ ] **Báo cáo (T5 26/11):** chương 2.3, 3.2 (phần SBT), 4.4, 4.5, 5.1, 5.2, phụ lục A.
- [ ] **Slide + video (T5 26/11):** slide tiêu chí 4 và chương 6. Đoạn video: NFT trong MetaMask, chuyển nhượng bị chặn, `checkOwnership`, CLI Web3.py xác thực chứng chỉ.

## 6. Quy chuẩn trình bày (rubric tiêu chí 5) và cách nộp phần mình

**Báo cáo (Word):**

- Cỡ chữ: rubric ghi **Word > 14**. Không chắc ngưỡng 14 có tính không thì hỏi lại giảng viên.
- Mọi hình và bảng đều có caption đánh số theo chương (Hình 3.2, Bảng 4.1), có câu nhắc tới trong bài.
- Bật kiểm tra chính tả tiếng Việt; tự đọc lại phần mình trước khi nộp.
- Mỗi số liệu, ảnh, trích dẫn đều có nguồn; gửi tài liệu tham khảo của mình cho Bằng.
- Chữ viết tắt dùng lần đầu phải viết đầy đủ; gửi danh sách viết tắt của mình cho Bằng để vào **bảng chữ viết tắt**.
- Số trang theo gợi ý trong [đề cương](08-de-cuong-bao-cao.md), khoảng 55 trang cả phụ lục.

**Slide:**

- Chữ **> 18** (nên dùng 20 trở lên).
- Nền và chữ tương phản rõ (nền sáng chữ tối hoặc ngược lại), không đặt chữ lên ảnh rối.
- Đề xuất tổng 20–25 slide, mỗi người 4–6 slide cho phần mình.

**Video:**

- Mỗi đoạn 2–3 phút, quay trên bản online (Sepolia).
- **Có caption** cho từng bước (bắt buộc theo rubric).
- Không lộ private key, seed phrase, JWT trên màn hình.

**Nộp phần mình** vào thư mục chung của nhóm trước **T5 26/11**: chương báo cáo (file Word), ảnh gốc, slide, đoạn video, danh sách viết tắt và tài liệu tham khảo. Việc có code thì mở PR vào `main` trước **T4 25/11**.
