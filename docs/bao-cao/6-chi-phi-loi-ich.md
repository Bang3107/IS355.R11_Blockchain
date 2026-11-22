# 6. Phân tích chi phí và lợi ích

> Phụ trách: **Thái Văn Vũ** (theo [`docs/09`](../09-lo-trinh-hoan-thanh.md), kế thừa khung phân tích [`docs/07`](../07-phan-tich-chi-phi.md) và bản nháp đơn giá ban đầu của Nguyễn Gia Bảo).
> Toàn bộ đơn giá thị trường và văn bản pháp quy đều kèm nguồn và ngày truy cập (21–22/11/2026).

## 6.1. So sánh hai quy trình nghiệp vụ

Ở **quy trình truyền thống**, mỗi lần ứng viên đi xin việc tại một doanh nghiệp mới, toàn bộ chi phí và thời gian xác minh lại lặp lại từ đầu: ứng viên đi chứng thực bản sao bằng cấp/bảng điểm → nộp hồ sơ → nhân sự (Human Resources — **HR**) gửi email hoặc công văn xác minh kèm lệ phí tới Phòng Đào tạo trường đại học hoặc bộ phận nhân sự công ty cũ → chờ phản hồi hành chính.

Với **VeriCred**, đơn vị phát hành chỉ tốn **1 lần giao dịch** đưa chứng chỉ lên blockchain và Soulbound Token (SBT) vào ví người học (tệp gốc và bảng điểm mã hóa lưu trên InterPlanetary File System — **IPFS**). Sau đó, nhà tuyển dụng xác thực trực tiếp qua lời gọi đọc `eth_call` hoàn toàn **miễn phí** và có kết quả trong **1–3 giây**.

## 6.2. Đơn giá đầu vào và nguồn trích dẫn (cập nhật 21–22/11/2026)

Bảng 6.1 tổng hợp toàn bộ đơn giá sử dụng cho mô hình tính toán chi phí của hai quy trình.

| Đại lượng | Giá trị sử dụng | Nguồn trích dẫn & ngày truy cập |
| --- | ---: | --- |
| Giá **ETH** | **1.701 USD** *(dao động 21–22/11: 1.648–1.732 USD)* | Coinglass / Binance Spot ETH/USD, truy cập ngày 22/11/2026 (`https://www.coinglass.com/`, `https://www.binance.com/`) |
| Tỷ giá **USD/VNĐ** | **25.980 VNĐ/USD** *(giá bán ra)* | Bảng tỷ giá ngoại tệ Ngân hàng TMCP Ngoại thương Việt Nam (**Vietcombank**), cập nhật 23:00 ngày 21/11/2026 (`https://www.vietcombank.com.vn/`) |
| Giá gas **Ethereum Mainnet** (trung bình) | **0,142 gwei** *(trong ngày 0,12–1,98 gwei)* | Etherscan Gas Tracker, truy cập ngày 21–22/11/2026 (`https://etherscan.io/gastracker`) |
| Giá gas **Ethereum Mainnet** (cao điểm nghẽn mạng) | *10,0 gwei (kịch bản giả định)* | Kịch bản xấu khi mạng L1 tắc nghẽn để kiểm tra biên độ rủi ro |
| Giá gas **Base (Layer 2)** | **0,005 gwei** | BaseScan Gas Tracker, truy cập ngày 21/11/2026 (`https://basescan.org/gastracker`) |
| Phí lưu trữ **Pinata IPFS** | Free: **0 USD** (1 GB, 500 file) · Picnic: **20 USD/tháng** (1 TB, 500 GB băng thông) | Pinata Pricing Plans (`https://pinata.cloud/pricing`) |
| Lệ phí chứng thực bản sao từ bản chính | **2.000 đ/trang** (trang 1–2) · **1.000 đ/trang** (từ trang 3), tối đa 200.000 đ/bản | Điều 4 **Thông tư 226/2016/TT-BTC** ngày 11/11/2016 của Bộ Tài chính (`https://thuvienphapluat.vn/van-ban/Thue-Phi-Le-Phi/Thong-tu-226-2016-TT-BTC-phi-chung-thuc-332308.aspx`) |
| Phí gửi kết quả xác minh văn bằng qua bưu điện | **20.000 đ/lần gửi** *(chuyển phát nhanh)* | Quy trình xác minh văn bằng bằng văn bản — Phòng Đào tạo ĐH, Trường ĐH CNTT (**UIT**) (`https://www.uit.edu.vn/tra-cuu/van-bang`) |
| Mức lương trung bình Chuyên viên tuyển dụng (HR) | **12.500.000 đ/tháng** *(phổ biến 10–18 triệu)* $\Rightarrow$ **~71.023 đ/giờ** *(chia 176 giờ công/tháng)* | Dữ liệu lương vị trí Chuyên viên tuyển dụng — **TopCV Việt Nam** (Báo cáo Thị trường Tuyển dụng 2025–2026) |
| Thời gian xử lý công văn xác minh truyền thống | **5 – 10 ngày làm việc** *(bằng ĐH trong nước)* · **20 – 45 ngày làm việc** *(bằng nước ngoài)* | Quy trình phúc đáp công văn tại các trường ĐH Việt Nam (`ukh.edu.vn`, `uit.edu.vn`); Bộ GD&ĐT Cục Quản lý chất lượng (`chinhphu.vn`) |

*Bảng 6.1: Tổng hợp thông số và đơn giá đầu vào từ các nguồn chính thức (cập nhật 21–22/11/2026).*

## 6.3. Tính toán chi phí phía Blockchain và IPFS (`VeriCred`)

Công thức chi phí phát hành một văn bằng trên hệ thống **VeriCred**:

```text
C_phat_hanh = gasUsed × giá_gas (gwei) × 10⁻⁹ × giá_ETH × tỷ_giá_VND
C_VeriCred(N) = C_phat_hanh + N × C_xac_thuc + C_luu_tru_IPFS   (với C_xac_thuc = 0)
```

Nhằm bảo đảm tính thận trọng cho báo cáo, nhóm tính toán trên **số đo thực tế Sepolia (`3.029.385 gas`)** — vốn đã chịu mức tăng phí tạo state mới của **EIP-8037 (Glamsterdam)** — đồng thời đối chiếu thêm trong ngoặc với mức `cancun` hiện hành (`724.983 gas` trước khi Mainnet kích hoạt Glamsterdam vào năm 2027) (Bảng 6.2).

| Kịch bản mạng triển khai | Giá gas | `gasUsed` (`Sepolia` / `Cancun`) | Phí (ETH) | Phí (USD) | Phí (VNĐ) |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Layer 2 (Base)** *(Khuyến nghị triển khai thật)* | 0,005 gwei | 3.029.385 *(724.983)* | 0,00001515 *(0,00000362)* | **0,0258 USD** *(0,0062 USD)* | **≈ 669 đ** *(≈ 160 đ)* |
| **Ethereum Mainnet** (trung bình hiện tại) | 0,142 gwei | 3.029.385 *(724.983)* | 0,00043017 *(0,00010295)* | **0,7317 USD** *(0,1751 USD)* | **≈ 19.010 đ** *(≈ 4.549 đ)* |
| **Ethereum Mainnet** (cao điểm nghẽn mạng) | 10,0 gwei | 3.029.385 *(724.983)* | 0,03029385 *(0,00724983)* | **51,53 USD** *(12,33 USD)* | **≈ 1.338.745 đ** *(≈ 320.384 đ)* |
| **Thu hồi chứng chỉ (`revokeCredential`)** trên Mainnet | 0,142 gwei | 576.033 *(74.296)* | 0,00008180 *(0,00001055)* | 0,1391 USD *(0,0179 USD)* | ≈ 3.615 đ *(≈ 466 đ)* |
| **Xác thực (`verifyCredential` / `checkOwnership`)** | **0** | **0 (`eth_call`)** | **0** | **0 USD** | **0 đ (Miễn phí)** |

*Bảng 6.2: Quy đổi chi phí phát hành, thu hồi và xác thực chứng chỉ trên VeriCred.*

*(Ghi chú về Layer 2: bảng 6.2 tính phần phí thực thi L2; trên thực tế các rollup như Base còn cộng thêm một khoản phí đăng dữ liệu nén lên L1 rất nhỏ sau nâng cấp EIP-4844 blobs — tổng phí một giao dịch L2 hiện nay vẫn dưới `0,03 USD` hay `< 1.000 đ`.)*

**Chi phí lưu trữ IPFS (Pinata):** Giả sử một bộ chứng chỉ (1 PDF bằng tốt nghiệp + 1 bảng điểm mã hóa AES-GCM + 1 metadata JSON) có tổng dung lượng **1,5 MB**:
- Ở giai đoạn thử nghiệm và quy mô đồ án (~660 hồ sơ đầu tiên trong giới hạn 1 GB, < 500 tệp hoặc tách hợp lý): gói **Pinata Free** tốn **0 đ**.
- Ở quy mô vận hành lớn dùng gói **Pinata Picnic** (`20 USD/tháng` cho `1 TB = 1.048.576 MB`): chi phí lưu trữ cho 1 bộ hồ sơ là `20 × (1,5 / 1.048.576) ≈ 0,0000286 USD/tháng` $\approx$ **0,74 đ/tháng**, tương đương **~89 đ cho 10 năm** (`< 100 đ`). Khoản phí này gần như bằng `0` khi tính vào giá thành xác minh.

## 6.4. Mô hình chi phí quy trình truyền thống và Điểm hòa vốn (`N`)

Xét mỗi lần ứng viên nộp hồ sơ và doanh nghiệp xác minh lý lịch theo quy trình giấy/công văn truyền thống:

```text
C_trad = C_sao_y + C_chuyen_phat + t_HR × w_HR
```

Trong đó:
- `C_sao_y` (theo **TT 226/2016/TT-BTC**): 1 bản sao bằng tốt nghiệp (1 trang: 2.000 đ) + 1 bản sao bảng điểm (ước tính 2 trang: 4.000 đ) = **6.000 đ/lần** *(tối thiểu; nếu tính 2 mặt bằng = 8.000 đ)*.
- `C_chuyen_phat`: Phí chuyển phát kết quả xác minh của trường ĐH (tham chiếu UIT **20.000 đ/lần**, chưa tính phong bì/cước chiều gửi công văn đi của doanh nghiệp) $\Rightarrow$ Tổng lệ phí hành chính thuần túy = **26.000 đ/lần**.
- `t_HR × w_HR`: Giả định thận trọng một nhân sự HR tốn **1 giờ công tổng hợp** (`t_HR = 1 giờ` gồm tiếp nhận bản sao, kiểm tra bằng mắt, soạn công văn/email xác minh tới trường và công ty cũ, theo dõi phản hồi, lưu hồ sơ — không tính thời gian chờ thụ động) với đơn giá lương trung bình TopCV `w_HR ≈ 71.023 đ/giờ` $\Rightarrow$ **Tổng chi phí thực tế đầy đủ `C_trad ≈ 97.023 đ/lần`**.

Gọi **`N`** là số lần một văn bằng được xác minh trong suốt sự nghiệp của người học. **VeriCred tiết kiệm hơn** khi `C_phat_hanh + C_luu_tru < N × C_trad`, tức đạt **điểm hòa vốn** tại `N_hoa_von = ceil(C_phat_hanh / C_trad)`. Kết quả tổng hợp tại Bảng 6.3 và Hình 6.1 (tính trên mức gas thận trọng nhất `3.029.385` của Sepolia).

| Kịch bản triển khai VeriCred | Chi phí phát hành 1 lần (`C_phat_hanh`) | `N` hòa vốn vs chỉ sao y (`6.000 đ/lần`) | `N` hòa vốn vs sao y + công văn (`26.000 đ/lần`) | `N` hòa vốn vs đủ chi phí + 1h HR (`97.023 đ/lần`) |
| --- | ---: | :---: | :---: | :---: |
| **Layer 2 Base** (`0,005 gwei`) | ≈ 669 đ | **1** | **1** | **1** |
| **Ethereum Mainnet TB** (`0,142 gwei`) | ≈ 19.010 đ | **4** | **1** | **1** |
| **Ethereum Mainnet cao điểm** (`10 gwei`) | ≈ 1.338.745 đ | 224 | 52 | **14** |

*Bảng 6.3: Điểm hòa vốn `N` giữa VeriCred (theo gas Sepolia EIP-8037) và quy trình truyền thống.*

![Biểu đồ chi phí tích lũy theo số lần xác minh văn bằng N](assets/bieu-do-chi-phi-tich-luy.png)

*Hình 6.1: So sánh chi phí tích lũy theo số lần xác minh `N` (`N = 1 → 15`) giữa quy trình truyền thống và VeriCred.*

**Kết luận định lượng từ Bảng 6.3 và Hình 6.1:**
1. Trên **Layer 2 (Base)**, VeriCred có lợi ngay từ **lần xác minh đầu tiên (`N = 1`)** ở mọi kịch bản so sánh (chi phí phát hành chỉ **~669 đ**, bằng khoảng **1/9** tiền photo công chứng 1 bộ hồ sơ và **< 1%** tổng chi phí xác minh truyền thống). Nếu sau 10 lần ứng tuyển (`N = 10`), tổng chi phí truyền thống tốn từ **260.000 đ** (chỉ lệ phí + công văn) đến **970.000 đ** (gồm nhân công HR), thì VeriCred trên Layer 2 vẫn giữ nguyên ở mức **669 đ** (tiết kiệm **~99,7% – 99,9%**).
2. Ngay cả khi triển khai trực tiếp trên **Ethereum Mainnet** ở mức gas hiện tại (`0,142 gwei`), hệ thống hòa vốn ngay tại **`N = 1`** khi tính cả phí công văn/nhân công HR, và sau **`N = 4`** lần nếu chỉ xét riêng tiền lệ phí sao y.
3. Khi mạng L1 tắc nghẽn nặng (`10 gwei`), ngưỡng hòa vốn vọt lên 14–224 lần. Điều này khẳng định kiến trúc triển khai thực tế tối ưu cho VeriCred là **Layer 2 (Base / Arbitrum / Optimism)**.

## 6.5. So sánh về thời gian và lợi ích phi tài chính

| Tiêu chí so sánh | Quy trình truyền thống | VeriCred (Blockchain + IPFS) |
| --- | --- | --- |
| **Ứng viên chuẩn bị minh chứng** | Mang bản gốc đi sao y chứng thực tại UBND/văn phòng công chứng (mất vài giờ – nửa ngày) | Chọn link / xuất mã QR chia sẻ từ User Portfolio (**vài giây**) |
| **Thời gian xác minh văn bằng** | **5 – 10 ngày làm việc** qua công văn (chỉ giờ hành chính); **20 – 45 ngày** với bằng nước ngoài | **1 – 3 giây**, hoạt động **24/7**, kể cả khi trường nghỉ lễ hoặc công ty cũ đã giải thể |
| **Phát hiện chỉnh sửa bằng cấp** | Khó phát hiện bản scan Photoshop bằng mắt thường | Tức thì: sai 1 byte khiến hàm băm **SHA-256** lệch hoàn toàn với `documentHash` on-chain |
| **Kiểm tra hàng loạt (nhiều ứng viên)** | Tuyến tính theo số lượng công văn gửi từng nơi | Tự động hoàn toàn qua REST API hoặc CLI **Web3.py** (`verify_cli.py`) |
| **Quyền riêng tư** | Bản sao giấy lộ toàn bộ CCCD, ngày sinh, bảng điểm chi tiết cho mọi nơi nộp | CCCD/GPA chỉ lưu dạng băm có `salt`; bảng điểm mã hóa **AES-GCM-256**; ứng viên tự quyết định có gửi kèm `#s/#k` hay không |

*Bảng 6.4: So sánh hiệu quả thời gian, khả năng kiểm toán và bảo mật giữa quy trình truyền thống và VeriCred.*

## 6.6. Hạn chế và chi phí ẩn cần cân nhắc khi triển khai thực tế

- **Quản trị khóa ví tổ chức:** Nếu ví đơn vị phát hành bị lộ hoặc mất khóa riêng (*private key*), tổ chức mất quyền thu hồi các chứng chỉ đã cấp $\Rightarrow$ cần nâng cấp lên ví đa chữ ký (**Multisig / Gnosis Safe**) ở môi trường thật.
- **Chi phí vận hành ban đầu (Onboarding):** Nhà trường và doanh nghiệp cần quy trình xác minh pháp nhân ngoài chuỗi trước khi quản trị viên gọi `addIssuer()`, cũng như chi phí duy trì dịch vụ pinning IPFS lâu dài.
- **Khung pháp lý & Quyền được lãng quên:** Dữ liệu ghi lên blockchain không thể xóa vĩnh viễn; thực tế triển khai cần tuân thủ quy định bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP) bằng việc không đưa dữ liệu định danh dạng rõ lên chuỗi như VeriCred đã thiết kế.

---

### Tài liệu trích dẫn Chương 6

- [1] Bộ Tài chính, *Thông tư số 226/2016/TT-BTC ngày 11/11/2016 quy định mức thu, chế độ thu, nộp, quản lý và sử dụng phí chứng thực*. URL: https://thuvienphapluat.vn/van-ban/Thue-Phi-Le-Phi/Thong-tu-226-2016-TT-BTC-phi-chung-thuc-332308.aspx
- [2] Phòng Đào tạo Đại học — Trường ĐH Công nghệ Thông tin (ĐHQG-HCM), *Hướng dẫn tra cứu và xác minh văn bằng tốt nghiệp*. URL: https://www.uit.edu.vn/tra-cuu/van-bang
- [3] Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank), *Bảng tỷ giá ngoại tệ (cập nhật 21/11/2026)*. URL: https://www.vietcombank.com.vn/
- [4] TopCV Việt Nam, *Báo cáo Thị trường Tuyển dụng 2025–2026 & Dữ liệu mức lương vị trí Chuyên viên tuyển dụng (Talent Acquisition)*. URL: https://www.topcv.vn/
- [5] Etherscan Gas Tracker (Ethereum Mainnet) & BaseScan Gas Tracker (Base Layer 2), truy cập 21/11/2026. URL: https://etherscan.io/gastracker · https://basescan.org/gastracker
- [6] Pinata Cloud, *IPFS Storage & Bandwidth Pricing Plans (Free & Picnic)*. URL: https://pinata.cloud/pricing
- [7] Ethereum Mainnet Historical Market Data (Coinglass / Binance Spot ETH/USD, ngày 22/11/2026). URL: https://www.coinglass.com/ · https://www.binance.com/
