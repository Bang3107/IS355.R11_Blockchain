# 07 · Phân tích chi phí & thời gian so với background check truyền thống

Khung phân tích cho **Chương 6** của báo cáo (phụ trách: Bằng + Bảo). Số liệu on-chain đã **đo thật** bằng test; số liệu của quy trình truyền thống và các đơn giá (giá gas, giá ETH, phí chứng thực...) **phải được thu thập có nguồn** ở tuần 5 — các con số đánh dấu *giả định* bên dưới chỉ để minh họa cách tính.

## 1. Hai quy trình

```mermaid
flowchart TB
    subgraph T["Truyền thống — lặp lại ở MỖI lần ứng tuyển"]
        T1["Ứng viên đi chứng thực bản sao bằng"] --> T2["HR kiểm tra bản sao bằng mắt"]
        T2 --> T3["HR gửi công văn / email xác minh tới trường"]
        T3 --> T4["Trường tra sổ gốc, phản hồi (giờ hành chính)"]
        T4 --> T5["HR liên hệ công ty cũ xác minh kinh nghiệm"]
        T5 --> T6["Kết luận sau nhiều ngày"]
    end
    subgraph B["VeriCred — trường phát hành MỘT lần"]
        B1["Trường phát hành: 1 giao dịch"] --> B2["Ứng viên gửi link / QR"]
        B2 --> B3["Nhà tuyển dụng quét: eth_call + tải IPFS"]
        B3 --> B4["Kết luận sau vài giây"]
    end
```

## 2. Mô hình chi phí

Ký hiệu: **N** = số lần một văn bằng được xác minh trong suốt sự nghiệp của người học (số lần ứng tuyển × số nơi kiểm tra).

**Truyền thống** (mỗi lần xác minh):

```text
C_trad = C_sao_y + t_HR × w_HR + t_truong × w_truong + C_dich_vu
T_trad = thời gian chờ trường / công ty cũ phản hồi
Tổng sau N lần = N × C_trad
```

**VeriCred:**

```text
C_bc   = C_phat_hanh (1 lần, phía trường) + N × C_xac_thuc + C_luu_tru_IPFS
C_phat_hanh = gasUsed × giá_gas × giá_ETH
C_xac_thuc  ≈ 0   (verifyCredential, checkOwnership là hàm view → eth_call, không tốn gas)
T_bc   ≈ vài giây
```

Vì `C_xac_thuc ≈ 0`, chi phí VeriCred gần như **không tăng theo N**, còn chi phí truyền thống tăng tuyến tính → VeriCred có lợi ngay khi `C_phat_hanh + C_luu_tru < N × C_trad`. Nên vẽ biểu đồ chi phí tích lũy theo N cho cả hai quy trình.

## 3. Chi phí on-chain đo được

Số liệu local đo bằng `npm run test:gas` (Hardhat EDR, `cancun`, optimizer 200 runs); số liệu thực tế lấy từ `gasUsed` trong transaction receipt trên **Sepolia** (`chainId 11155111`, deploy ngày 16/11/2026 & seed ngày 18/11/2026):

| Thao tác | Ai trả | Gas (Hardhat local) | Gas thực tế (Sepolia receipt) | Phí thực tế (Sepolia ETH) |
| --- | --- | ---: | ---: | ---: |
| Deploy 2 hợp đồng + cấp `MINTER_ROLE` | Đơn vị vận hành (1 lần) | ≈ 3.733.000 | **25.775.691** (`9.632.897` + `16.009.284` + `133.510`) | 0,025775691 (ở 1,0 gwei) |
| `addIssuer` | Đơn vị vận hành (mỗi trường/công ty) | ≈ 170.000 | **910.634** | 0,000009106 (ở 0,01 gwei) |
| `issueCredential` (gồm mint SBT) | Trường / công ty | ≈ 725.000 | **2.529.463 – 3.029.385** (`Certificate` / `Degree`) | 0,002529 – 0,003029 (ở 1,0 gwei) |
| `revokeCredential` | Trường / công ty | ≈ 74.000 – 119.000 | **576.033** | 0,000576033 (ở 1,0 gwei) |
| `verifyCredential`, `checkOwnership` | Nhà tuyển dụng | **0** | **0** (`eth_call`) | **0** |

> Ghi chú: `gasUsed` trên Sepolia cao hơn mô phỏng Hardhat `cancun` cục bộ do biểu phí gas của mạng Sepolia thực tế đối với việc khởi tạo contract và ghi nhiều storage slot mới (SSTORE/create), trong khi truy vấn xác thực (`verifyCredential`, `checkOwnership`) vẫn hoàn toàn miễn phí (`0 gas`). Các giao dịch đối chiếu trên Sepolia Etherscan: deploy SBT [`0x0157…10a`](https://sepolia.etherscan.io/tx/0x0157bfcf3bd1fa9a197c6d326f092eb4887073e73bd9522150be7ab42e1aa10a), deploy Registry [`0xc381…0f4`](https://sepolia.etherscan.io/tx/0xc381431a6573c278305564bfe8bb37db326b4965e068ee74f2591d69e36580f4), `grantRole` [`0xd652…c8e`](https://sepolia.etherscan.io/tx/0xd652718f3b68c576a35fe644d199fed3f045d31f7d13a681c3881cde369e3c8e), `addIssuer` [`0x9b62…c19`](https://sepolia.etherscan.io/tx/0x9b62f17090826e737910b9ac26e66e355754d2840ed6a728b40ce93c7a6e6c19), `issueCredential` [`0xe56b…d62`](https://sepolia.etherscan.io/tx/0xe56b5c6973cfd21717268d90e9a85ef63382d1f0c0a8992abe03cdf77e98cd62), `revokeCredential` [`0xcf30…63b`](https://sepolia.etherscan.io/tx/0xcf30af932565d4353e7ab357e460aed965a2b0a458cdf4b23b320059e4d0663b).

Quy đổi minh họa cho **một lần phát hành** (725.000 gas) — *giả định 1 ETH = 3.000 USD*, thay bằng số thực khi viết báo cáo:

| Mạng | Giá gas (*giả định*) | Phí (ETH) | Phí (USD, *giả định*) |
| --- | ---: | ---: | ---: |
| Ethereum mainnet, lúc thấp điểm | 1 gwei | 0,000725 | ≈ 2,2 |
| Ethereum mainnet, lúc cao điểm | 10 gwei | 0,00725 | ≈ 21,8 |
| Layer 2 (Base / Optimism / Arbitrum) | 0,01 gwei | 0,00000725 | ≈ 0,02 (+ phí dữ liệu L1, nhỏ) |
| Sepolia (đồ án) | — | ETH thử nghiệm | 0 |

Công thức: `phí (ETH) = gas × giá_gas (gwei) × 10⁻⁹`. Nhận xét cần đưa vào báo cáo: triển khai thực tế nên chọn **Layer 2** để chi phí phát hành chỉ vài cent, còn xác thực luôn miễn phí.

## 4. So sánh thời gian

| Bước | Truyền thống | VeriCred |
| --- | --- | --- |
| Ứng viên chuẩn bị bằng chứng | Đi chứng thực bản sao (*cần khảo sát*: nửa ngày?) | Gửi link/QR — vài giây |
| Xác minh văn bằng với trường | *Cần khảo sát*: vài ngày – vài tuần, chỉ giờ hành chính | 1–3 giây, 24/7 |
| Xác minh kinh nghiệm làm việc | Phụ thuộc công ty cũ còn hoạt động & hợp tác | Như văn bằng |
| Phát hiện bằng bị chỉnh sửa | Khó, cần chuyên môn | Tức thì: SHA-256 không khớp |
| Kiểm tra hàng loạt (nhiều ứng viên) | Tuyến tính theo số hồ sơ | Tự động qua API / CLI Web3.py |

## 5. Lợi ích định tính

- **Chống giả mạo:** chỉ ví đã định danh mới phát hành được; mọi thay đổi trên file đều làm lệch hash.
- **Không phụ thuộc bên thứ ba:** xác thực được kể cả khi trường đổi hệ thống hay công ty cũ đã giải thể.
- **Người học kiểm soát dữ liệu:** tự chọn chia sẻ kèm hay không kèm salt/khóa bảng điểm.
- **Minh bạch thu hồi:** bằng bị thu hồi hiển thị ngay kèm lý do và thời điểm.
- **Giảm tải hành chính** cho phòng đào tạo của trường (không phải trả lời công văn xác minh).

## 6. Hạn chế & chi phí ẩn

- Chi phí đưa trường/doanh nghiệp vào hệ thống: xác minh danh tính, đào tạo, quản lý khóa ví.
- Mất khóa ví của trường = không thu hồi được chứng chỉ đã cấp → cần ví đa chữ ký, quy trình lưu khóa.
- Phí gas trên mainnet biến động.
- Giá trị pháp lý của văn bằng số cần khung pháp lý đi kèm.
- Phải duy trì việc lưu trữ (pin) file trên IPFS.
- Chỉ phát huy hiệu quả khi đủ nhiều đơn vị cùng tham gia (hiệu ứng mạng).

## 7. Việc cần làm cho Chương 6 (tuần 5)

- [x] Gas thực tế từ receipt giao dịch trên Sepolia (Vũ — việc TV-7).
- [ ] Giá gas mainnet & L2 và giá ETH tại ngày viết (Etherscan Gas Tracker, trình duyệt khối của L2, CoinGecko) — ghi ngày truy cập.
- [ ] Mức phí chứng thực bản sao hiện hành theo văn bản của Bộ Tài chính về phí chứng thực (VD Thông tư 226/2016/TT-BTC — kiểm tra còn hiệu lực).
- [ ] Thời gian xác minh văn bằng thực tế: hỏi phòng Đào tạo / phòng nhân sự quen biết, hoặc khảo sát nhanh 5–10 người đã đi làm; ghi rõ cách thu thập.
- [ ] Lương giờ tham khảo của nhân viên HR (báo cáo khảo sát lương có nguồn) để quy thời gian ra tiền.
- [ ] Bảng giá lưu trữ Pinata.
- [ ] Tính điểm hòa vốn theo N và vẽ biểu đồ chi phí tích lũy.
