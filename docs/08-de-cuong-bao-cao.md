# 08 · Đề cương báo cáo

Báo cáo viết bằng Word (Google Docs khi viết chung), xuất PDF khi nộp. Mỗi mục ghi người phụ trách; Bằng ghép và thống nhất văn phong ở tuần 6. Số trang là gợi ý.

| Chương / mục | Nội dung chính | Phụ trách | Trang | Nguồn trong repo |
| --- | --- | --- | ---: | --- |
| **1. Giới thiệu** | Bối cảnh background check, bằng giả; mục tiêu, phạm vi, đóng góp; cấu trúc báo cáo | Bằng | 3 | `docs/01` §1, §6 |
| **2. Cơ sở lý thuyết** | | | 10 | |
| 2.1 Blockchain & Ethereum | Sổ cái phân tán, đồng thuận, smart contract, gas, testnet | Bằng | 3 | — |
| 2.2 IPFS & mật mã | Content addressing, CID, pinning; SHA-256, keccak256, salt; AES-GCM | Bảo | 3 | `docs/04` |
| 2.3 NFT & Soulbound Token | ERC-721, ERC-165, SBT, ERC-5192 | Vũ | 2 | `docs/03` §5 |
| 2.4 Ứng dụng Web3 | Ví MetaMask, ethers.js, Web3.py, mô hình ký giao dịch | Hương | 2 | — |
| **3. Phân tích & thiết kế** | | | 12 | |
| 3.1 Phân tích yêu cầu & kiến trúc | Tác nhân, use case, yêu cầu ↔ rubric, quyết định thiết kế, kiến trúc tổng thể, luồng nghiệp vụ | Bằng | 4 | `docs/01`, `docs/02` |
| 3.2 Thiết kế smart contract | Lược đồ Credential/Issuer, hàm, sự kiện, 2 ràng buộc logic, cơ chế soulbound | Bằng, Vũ | 4 | `docs/03` |
| 3.3 Thiết kế dữ liệu | Metadata JSON, 3 loại dữ liệu IPFS, lược đồ băm, gói bí mật | Bảo | 2 | `docs/04`, `shared/` |
| 3.4 Thiết kế giao diện | Wireframe 4 trang, luồng người dùng | Hương | 2 | — |
| **4. Hiện thực** | | | 12 | |
| 4.1 CredentialRegistry (TC1) | Code chính, giải thích kiểm tra quyền & tính duy nhất | Bằng | 3 | `blockchain/contracts/` |
| 4.2 Giao diện (TC2) | Issuer Portal, Portfolio, Verifier — ảnh chụp + giải thích | Hương | 4 | `frontend/` |
| 4.3 Tích hợp IPFS (TC3) | Upload qua Pinata, Retrieve, mã hóa bảng điểm | Bảo | 2 | `backend/`, `frontend/src/lib/` |
| 4.4 Soulbound Token (TC4) | Mint, chặn chuyển nhượng, `checkOwnership`, NFT trong MetaMask | Vũ | 2 | `CredentialSBT.sol` |
| 4.5 Backend & Web3.py | API xác thực cho HR, CLI | Vũ | 1 | `backend/` |
| **5. Kiểm thử & đánh giá** | | | 6 | |
| 5.1 Unit test & coverage | 32 test, coverage 100%, nhóm test | Vũ | 2 | `docs/03` §8 |
| 5.2 Chi phí gas | Bảng gas local + Sepolia (receipt thật) | Vũ | 1 | `npm run test:gas` |
| 5.3 Kiểm thử end-to-end | Bảng test case + kết quả | Bằng | 2 | — |
| 5.4 Bảo mật & quyền riêng tư | Ai thấy gì, mô hình đe dọa, hạn chế | Bảo | 1 | `docs/04` §8–9 |
| **6. Phân tích chi phí & lợi ích** | So sánh thời gian, chi phí với background check truyền thống; điểm hòa vốn; L1 vs L2 | Bằng, Bảo | 4 | `docs/07` |
| **7. Kết luận & hướng phát triển** | Kết quả đạt được ↔ rubric, hạn chế, hướng phát triển (W3C VC/DID, L2, multisig, khóa duy nhất theo issuer) | Bằng | 2 | — |
| Phụ lục A. Cài đặt & triển khai | Chạy local, deploy Sepolia, verify Etherscan | Vũ | 2 | READMEs |
| Phụ lục B. Hướng dẫn sử dụng | Từng màn hình cho 4 vai trò | Hương | 3 | — |
| Phụ lục C. Phân công & đóng góp | Bảng việc, % đóng góp, link commit/PR | Bằng | 1 | `docs/05` |
| Tài liệu tham khảo | EIP-721, EIP-5192, docs Hardhat/OpenZeppelin/Pinata/ethers/Web3.py, số liệu chi phí có nguồn | Cả nhóm | 1 | — |

**Quy ước trình bày:** hình/bảng đánh số theo chương (Hình 3.2, Bảng 4.1); code trích dẫn ngắn (≤ 20 dòng), phần còn lại dẫn link GitHub; mọi số liệu chi phí phải có nguồn.
