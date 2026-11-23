# Bảng chữ viết tắt & Tài liệu tham khảo (phần của Nguyễn Gia Bảo)

> Gửi Phạm Bằng để ghép vào **Bảng chữ viết tắt** và **Tài liệu tham khảo chung** ([`docs/09`](../09-lo-trinh-hoan-thanh.md) §6). Chỉ liệt kê mục **chưa có** trong [danh sách của Vũ](vu-viet-tat-va-tham-khao.md) (AES-GCM, CID, IPFS, JSON, RBAC, SHA-256… đã có).

## 1. Chữ viết tắt bổ sung

| Chữ viết tắt | Tiếng Anh đầy đủ | Nghĩa tiếng Việt | Dùng ở mục |
| --- | --- | --- | --- |
| **AEAD** | Authenticated Encryption with Associated Data | Mã hóa có xác thực (vừa giữ bí mật vừa phát hiện sửa đổi) | 2.2 |
| **AES** | Advanced Encryption Standard | Chuẩn mã hóa khối đối xứng nâng cao | 2.2 |
| **CORS** | Cross-Origin Resource Sharing | Cơ chế cho phép trang web gọi API ở tên miền khác | 4.3 |
| **EIP-191** | Ethereum Improvement Proposal 191 | Chuẩn ký thông điệp bằng ví Ethereum (`personal_sign`) | 4.3 |
| **FIPS** | Federal Information Processing Standards | Bộ tiêu chuẩn xử lý thông tin của NIST (Hoa Kỳ) | 2.2 |
| **GCM** | Galois/Counter Mode | Chế độ hoạt động của mã khối có xác thực | 2.2 |
| **HTTP(S)** | Hypertext Transfer Protocol (Secure) | Giao thức truyền siêu văn bản (bảo mật) | 2.2, 3.3 |
| **IV** | Initialization Vector | Vectơ khởi tạo (nonce) của phép mã hóa | 2.2, 3.3 |
| **JWT** | JSON Web Token | Mã thông báo truy cập dạng JSON có chữ ký (khóa API Pinata) | 4.3, 5.4 |
| **KB / MB / TB** | Kilobyte / Megabyte / Terabyte | Đơn vị dung lượng dữ liệu | 2.2, 4.3 |
| **NIST** | National Institute of Standards and Technology | Viện Tiêu chuẩn và Công nghệ Quốc gia Hoa Kỳ | 2.2 |
| **PBKDF2** | Password-Based Key Derivation Function 2 | Hàm dẫn xuất khóa chậm (chống dò thử) | 5.4 |
| **PDF** | Portable Document Format | Định dạng tài liệu di động | 3.3, 4.3 |
| **RFC** | Request for Comments | Tài liệu chuẩn Internet của IETF | 2.2 |
| **SHA-3** | Secure Hash Algorithm 3 | Chuẩn hàm băm thế hệ 3 (FIPS 202) | 2.2 |
| **URL** | Uniform Resource Locator | Địa chỉ tài nguyên trên web | 3.3 |

## 2. Tài liệu tham khảo (định dạng IEEE)

[B1] Protocol Labs, “Content addressing and CIDs,” *IPFS Docs*. [Online]. Available: https://docs.ipfs.tech/concepts/content-addressing/ (truy cập 23/11/2026).

[B2] Multiformats, “CID (Content IDentifier) specification,” *GitHub*. [Online]. Available: https://github.com/multiformats/cid (truy cập 23/11/2026).

[B3] Pinata, “Upload a file — API v3,” *Pinata Docs*. [Online]. Available: https://docs.pinata.cloud/api-reference/endpoint/upload-a-file (truy cập 23/11/2026).

[B4] National Institute of Standards and Technology, *Secure Hash Standard (SHS)*, FIPS PUB 180-4, Aug. 2015.

[B5] National Institute of Standards and Technology, *SHA-3 Standard: Permutation-Based Hash and Extendable-Output Functions*, FIPS PUB 202, Aug. 2015.

[B6] G. Bertoni, J. Daemen, M. Peeters, and G. Van Assche, *The Keccak Reference*, version 3.0, Jan. 2011.

[B7] National Institute of Standards and Technology, *Advanced Encryption Standard (AES)*, FIPS PUB 197 (updated), May 2023.

[B8] M. Dworkin, *Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC*, NIST SP 800-38D, Nov. 2007.

[B9] W3C, “Web Cryptography API,” W3C Recommendation, Jan. 2017. [Online]. Available: https://www.w3.org/TR/WebCryptoAPI/

[B10] S. Josefsson, “The Base16, Base32, and Base64 Data Encodings,” RFC 4648, IETF, Oct. 2006.

[B11] M. H. Swende and N. Johnson, “EIP-191: Signed Data Standard,” *Ethereum Improvement Proposals*, 2016. [Online]. Available: https://eips.ethereum.org/EIPS/eip-191

[B12] JSON Schema, “JSON Schema Draft 2020-12.” [Online]. Available: https://json-schema.org/draft/2020-12

[B13] Chính phủ nước CHXHCN Việt Nam, *Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân*, ngày 17/4/2023.
