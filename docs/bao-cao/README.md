# Bản nháp nội dung Báo cáo (Thư mục `docs/bao-cao/`)

Các mục báo cáo được soạn dạng Markdown để review qua Pull Request theo [đề cương](../08-de-cuong-bao-cao.md) và [lộ trình hoàn thành](../09-lo-trinh-hoan-thanh.md), sau đó ghép vào bản Word/PDF hoàn chỉnh.

## 1. Các mục hoàn thành của Thái Văn Vũ (TC4, Web3.py & Chương 6)

| Mục | Tiêu đề | Tệp | Trạng thái |
| --- | --- | --- | --- |
| 2.3 | NFT và Soulbound Token (ERC-721, ERC-165, SBT, ERC-5192) | [2.3-nft-va-soulbound-token.md](2.3-nft-va-soulbound-token.md) | ✅ Xong (kèm trích dẫn chuẩn EIP & SSRN) |
| 3.2 (SBT) | Thiết kế hợp đồng `CredentialSBT` | [3.2-thiet-ke-credential-sbt.md](3.2-thiet-ke-credential-sbt.md) | ✅ Xong |
| 4.4 | Hiện thực Soulbound Token (TC4) & Tích hợp Frontend | [4.4-hien-thuc-soulbound-token.md](4.4-hien-thuc-soulbound-token.md) | ✅ Xong (cần chèn 3 ảnh MetaMask/Verifier trước khi nộp Word) |
| 4.5 | Backend FastAPI và công cụ dòng lệnh Web3.py | [4.5-backend-web3py.md](4.5-backend-web3py.md) | ✅ Xong (kèm kết quả chạy thật trên Sepolia) |
| 5.1 | Kiểm thử tự động, độ phủ 100% và phân tích tĩnh Slither | [5.1-kiem-thu-va-coverage.md](5.1-kiem-thu-va-coverage.md) | ✅ Xong (cập nhật số liệu chạy ngày 22/11/2026) |
| 5.2 | Phân tích chi phí Gas (Local `cancun` vs Sepolia EIP-8037) | [5.2-chi-phi-gas.md](5.2-chi-phi-gas.md) | ✅ Xong (kèm biểu đồ `bieu-do-so-sanh-gas.png`) |
| 6 | Phân tích chi phí và lợi ích *(kế thừa nháp Bảo + hoàn thiện nguồn & biểu đồ)* | [6-chi-phi-loi-ich.md](6-chi-phi-loi-ich.md) | ✅ Xong (kèm biểu đồ `bieu-do-chi-phi-tich-luy.png`) |
| Phụ lục A | Cài đặt môi trường, triển khai Sepolia & Verify Etherscan | [phu-luc-a-cai-dat-trien-khai.md](phu-luc-a-cai-dat-trien-khai.md) | ✅ Xong |
| Minh chứng | Nhật ký kiểm chứng SBT, chặn chuyển nhượng, CLI/API trên Sepolia | [minh-chung-sbt-sepolia.md](minh-chung-sbt-sepolia.md) | ✅ Xong |
| Ghép chung | Chữ viết tắt, Tài liệu tham khảo, Slide & Kịch bản Video có Caption | [vu-viet-tat-va-tham-khao.md](vu-viet-tat-va-tham-khao.md) · [vu-slide-va-kich-ban-video.md](vu-slide-va-kich-ban-video.md) | ✅ Xong |

## 1b. Các mục của Nguyễn Gia Bảo (TC3 · IPFS)

| Mục | Tiêu đề | Tệp | Trạng thái |
| --- | --- | --- | --- |
| 2.2 | IPFS và các kỹ thuật mật mã (CID, SHA-256/Keccak-256, băm có salt, AES-GCM) | [2.2-ipfs-va-mat-ma.md](2.2-ipfs-va-mat-ma.md) | ✅ Xong |
| 3.3 | Thiết kế dữ liệu (3 loại dữ liệu IPFS, metadata + JSON Schema, lược đồ băm, gói bí mật) | [3.3-thiet-ke-du-lieu.md](3.3-thiet-ke-du-lieu.md) | ✅ Xong (cần 1 hình kiến trúc dữ liệu) |
| 4.3 | Tích hợp IPFS: upload, **RBAC + ma trận quyền**, retrieve, kiểm thử | [4.3-tich-hop-ipfs.md](4.3-tich-hop-ipfs.md) | ✅ Xong (cần chèn 7 ảnh chụp từ bản online) |
| 5.4 | Bảo mật & quyền riêng tư (mô hình đe dọa, hạn chế) | [5.4-bao-mat-rieng-tu.md](5.4-bao-mat-rieng-tu.md) | ✅ Xong |
| Ghép chung | Chữ viết tắt bổ sung, tài liệu tham khảo, slide & kịch bản video có caption | [bao-viet-tat-va-tham-khao.md](bao-viet-tat-va-tham-khao.md) · [bao-slide-va-kich-ban-video.md](bao-slide-va-kich-ban-video.md) | ✅ Xong |
| File demo | 4 PDF dữ liệu giả (bằng, bảng điểm, xác nhận kinh nghiệm, bằng đã sửa) | [shared/demo/](../../shared/demo/README.md) | ✅ Xong |

Chương 6 do Vũ hoàn thiện (kế thừa bản nháp số liệu của Bảo). Checklist rà soát quyền riêng tư GB-6: `docs/04` §10 (PR #11).

## 2. Các mục của thành viên khác (theo `docs/08` & `docs/09`)

- **Phạm Bằng (TC1 & tổng hợp):** Chương `1`, `2.1`, `3.1`, `3.2` (Registry), `4.1`, `5.3`, `7`, `Phụ lục C` (và bộ test case `docs/10-test-case-e2e.md` trên nhánh `test/tc1-e2e-testnet`).
- **Nguyễn Lan Hương (TC2):** Mục `2.4`, `3.4`, `4.2`, `Phụ lục B`.
