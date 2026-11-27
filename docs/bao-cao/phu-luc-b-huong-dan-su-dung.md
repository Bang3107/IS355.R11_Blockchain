# Phụ lục B. Hướng dẫn sử dụng

> Phần Tiêu chí 2 · Khoảng 3 trang · Viết theo bản online trỏ mạng **Sepolia**. Số hiệu bảng đánh theo phụ lục (Bảng B.1…). Ảnh từng bước lấy từ video demo nếu cần minh họa.

## B.1. Chuẩn bị

| Vai trò | Cần ví MetaMask? | Cần Sepolia ETH? | Trang dùng |
| --- | :---: | :---: | --- |
| Quản trị viên | Có — ví có quyền quản trị (`DEFAULT_ADMIN_ROLE`) | Có — `addIssuer` ≈ 0,9 triệu gas (≈ 0,0009 ETH khi giá gas 1 gwei) | Quản trị |
| Đơn vị phát hành (trường học, doanh nghiệp) | Có — ví đã được quản trị viên định danh | Có — `issueCredential` ≈ 3 triệu gas (≈ 0,003 ETH khi giá gas 1 gwei), `revokeCredential` ≈ 0,6 triệu gas | Issuer Portal |
| Người học / ứng viên | Có — ví nhận Soulbound Token | Không | User Portfolio |
| Nhà tuyển dụng | **Không** | **Không** | Verifier Tool |

*Bảng B.1: Yêu cầu theo vai trò (lượng gas đo trên Sepolia, mục 5.2; phí thực tế = gas × giá gas lúc gửi).*

1. Cài tiện ích **MetaMask** cho Chrome/Edge (máy tính) hoặc ứng dụng MetaMask (điện thoại), tạo ví và cất kỹ cụm từ khôi phục (*Secret Recovery Phrase*). Không bao giờ nhập cụm từ này vào trang web nào.
2. Mở địa chỉ web của hệ thống, bấm **Kết nối ví** ở góc trên bên phải. Nếu ví chưa có mạng Sepolia, MetaMask hỏi *thêm mạng* rồi *chuyển mạng* — bấm **Duyệt**. Thanh trên cùng hiện chấm xanh cạnh địa chỉ ví là đã sẵn sàng; nếu hiện nút **Sai mạng — đổi mạng**, bấm nút đó.
3. Ví cần trả phí (quản trị viên, đơn vị phát hành) xin Sepolia ETH miễn phí từ một *faucet* (ví dụ Google Cloud Web3 Faucet, Alchemy Sepolia Faucet).
4. Trang chủ có khung **Trạng thái cấu hình**: dòng “Kết nối hợp đồng: OK — N chứng chỉ on-chain” cho biết ứng dụng đã đọc được hợp đồng trên Sepolia.

## B.2. Quản trị viên — định danh đơn vị phát hành

1. Mở trang **Quản trị**, kết nối ví quản trị. Dòng thông báo xác nhận ví có quyền quản trị; ví khác chỉ xem được danh sách.
2. Ở khung **Thêm đơn vị phát hành**, nhập địa chỉ ví của đơn vị (đơn vị tự gửi), tên đơn vị, chọn loại (*Cơ sở giáo dục* hoặc *Doanh nghiệp*) và website.
   - Cơ sở giáo dục được cấp *Bằng tốt nghiệp* và *Chứng chỉ*; doanh nghiệp được cấp *Chứng chỉ* và *Xác nhận kinh nghiệm làm việc*.
3. Bấm **Thêm đơn vị phát hành** → MetaMask hiện giao dịch `addIssuer` → **Xác nhận**. Khi trạng thái chuyển “Thành công”, đơn vị xuất hiện trong bảng **Danh sách đơn vị phát hành**.
4. Gỡ quyền: bấm **Gỡ quyền** ở dòng đơn vị → xác nhận trên MetaMask. Đơn vị bị gỡ không phát hành và không upload lên IPFS được nữa, nhưng các chứng chỉ đã cấp vẫn giữ nguyên trạng thái. Bấm **Kích hoạt lại** để định danh lại.

## B.3. Đơn vị phát hành — phát hành và thu hồi chứng chỉ

**Phát hành**

1. Mở **Issuer Portal**, kết nối ví đơn vị. Dòng thông báo màu xanh ghi tên đơn vị và các loại chứng chỉ được cấp.
2. Điền form **Phát hành chứng chỉ mới**:
   - *Người nhận:* địa chỉ ví người học (Soulbound Token được mint vào ví này và không chuyển đi được), họ tên, số CCCD (chỉ mã băm được ghi lên blockchain).
   - *Văn bằng:* loại, số hiệu (in trên văn bằng; hệ thống tự viết hoa và báo ngay nếu số hiệu đã được dùng), tên văn bằng, ngày cấp, ngày hết hạn (bỏ trống nếu vô thời hạn).
   - *Thông tin tốt nghiệp* (bằng tốt nghiệp): tên trường, ngành, trình độ, năm tốt nghiệp, GPA (không bắt buộc) và thang điểm; hoặc *Thông tin công việc* (xác nhận kinh nghiệm): vị trí, phòng ban, ngày bắt đầu/kết thúc.
   - *Tệp đính kèm:* file bằng gốc (PDF, PNG hoặc JPG, tối đa 10 MB) và bảng điểm (PDF, không bắt buộc — được mã hóa trước khi upload).
3. Bấm **Ký xác nhận & phát hành**. MetaMask hiện hai yêu cầu:
   - **Yêu cầu chữ ký** “VeriCred: xác nhận quyền upload lên IPFS” — miễn phí, chứng minh ví của đơn vị;
   - **Giao dịch** `issueCredential` — trả phí gas, ghi chứng chỉ lên blockchain và mint Soulbound Token cho người nhận.
4. Màn hình kết quả hiện mã Soulbound Token, các CID trên IPFS, link giao dịch và **Gói bí mật**. Cho người nhận quét mã QR, hoặc bấm **Tải file JSON** / **Sao chép** rồi gửi qua kênh riêng (email trường, cổng sinh viên). Gói chỉ hiển thị một lần; thiếu gói thì người học không chia sẻ được bảng điểm và việc đối chiếu CCCD/GPA.
5. Nếu lỡ từ chối giao dịch trên MetaMask, bấm **Ký lại trên MetaMask** — không phải upload lại file.

**Thu hồi**

1. Ở bảng **Chứng chỉ đã phát hành**, bấm **Thu hồi** tại dòng cần thu hồi.
2. Nhập lý do (bắt buộc, tối đa 200 ký tự, công khai trên blockchain) → **Xác nhận thu hồi** → xác nhận giao dịch trên MetaMask. Trạng thái chuyển “Đã thu hồi” kèm thời điểm và lý do; mọi lần xác thực sau đó đều thấy **ĐÃ THU HỒI**.

## B.4. Người học — xem và chia sẻ chứng chỉ

1. Mở **User Portfolio**, bấm **Kết nối ví MetaMask** (ví đã nhận bằng). Trang chỉ đọc dữ liệu, không gửi giao dịch nào. Ví chưa có chứng chỉ thì trang hiện địa chỉ ví đầy đủ kèm nút **Sao chép địa chỉ** để gửi cho đơn vị cấp.
2. Chọn một chứng chỉ trong khung **Chứng chỉ của bạn** để xem chi tiết: thông tin văn bằng, đơn vị cấp, trạng thái, link mở file bằng gốc.
3. **Nhập gói bí mật** đơn vị cấp đã giao: dán nội dung JSON rồi bấm **Lưu gói bí mật**, hoặc **Chọn file JSON**, hoặc **Quét mã QR**. Thẻ chứng chỉ hiện nhãn “Đã có gói bí mật”. Gói chỉ lưu trên trình duyệt đang dùng; dùng máy chung thì bấm **Xóa khỏi trình duyệt này** sau khi xong.
4. Ở khung **Chia sẻ cho nhà tuyển dụng**, chọn những gì muốn kèm theo link:
   - **Salt** — cho phép nhà tuyển dụng đối chiếu CCCD/GPA bạn khai trong hồ sơ;
   - **Khóa bảng điểm** — cho phép nhà tuyển dụng xem bảng điểm.
5. Gửi link (**Sao chép link**) hoặc cho nhà tuyển dụng quét **mã QR**. Bấm **Mở thử trong Verifier** để xem trước nhà tuyển dụng sẽ thấy gì.
6. Xem bảng điểm: bấm **Xem bảng điểm** (cần gói bí mật có khóa). Thêm bằng vào ví: bấm **Thêm NFT vào MetaMask**, hoặc trong MetaMask chọn tab *NFTs* → *Import NFT* và nhập địa chỉ hợp đồng `CredentialSBT` cùng *Token ID* hiển thị trên trang.

## B.5. Nhà tuyển dụng — xác thực chứng chỉ

1. Mở link ứng viên gửi, hoặc mở **Verifier Tool** rồi gõ số hiệu / bấm **Quét QR** (điện thoại dùng camera sau; máy không có camera thì **Chọn ảnh mã QR**). Không cần ví, không mất phí.
2. Đọc kết luận lớn ở đầu trang: **HỢP LỆ**, **ĐÃ THU HỒI** (kèm lý do), **HẾT HẠN** hoặc **KHÔNG TỒN TẠI**.
3. Kiểm tra tiếp các thẻ bên dưới:
   - **Đơn vị cấp:** tên, website và nhãn “Đang được định danh” — đối chiếu với đơn vị thật;
   - **Quyền sở hữu Soulbound Token:** ví ứng viên khai có đúng đang giữ bằng này không (link chia sẻ tự điền ví);
   - **Kiểm tra toàn vẹn file bằng:** bấm **Retrieve từ IPFS & đối chiếu** để tải bản gốc; kéo-thả file PDF ứng viên gửi qua email để phát hiện bản đã bị sửa;
   - **Đối chiếu CCCD / GPA:** nhập số CCCD trên căn cước ứng viên (và GPA ứng viên khai) → **Đối chiếu** → “Khớp” / “Không khớp”. Dữ liệu nhập chỉ được băm trên trình duyệt, không gửi đi;
   - **Bảng điểm:** bấm **Xem bảng điểm** khi link có kèm khóa.

## B.6. Xử lý sự cố thường gặp

| Hiện tượng | Nguyên nhân | Cách xử lý |
| --- | --- | --- |
| Nút **Sai mạng — đổi mạng** trên thanh trên cùng | MetaMask đang ở mạng khác Sepolia | Bấm nút, duyệt chuyển mạng trong MetaMask |
| Issuer Portal báo “chưa được định danh là đơn vị phát hành” | Ví chưa được quản trị viên thêm, hoặc đang chọn nhầm tài khoản | Gửi địa chỉ ví cho quản trị viên; kiểm tra tài khoản đang chọn trong MetaMask |
| “Số hiệu … đã được dùng” | Số hiệu đã phát hành trước đó (mỗi số hiệu chỉ một lần) | Kiểm tra lại số hiệu in trên văn bằng |
| “Không kết nối được backend” khi phát hành | Máy chủ backend miễn phí đang “ngủ” | Chờ 30–60 giây rồi bấm lại (mở trước `/api/health` của backend) |
| “Gateway IPFS không phản hồi…” | Gateway IPFS chậm ở lần tải đầu | Bấm thử lại; kết quả xác thực vẫn đúng vì đọc trực tiếp từ blockchain |
| Không bật được camera để quét QR | Trình duyệt chặn quyền camera, hoặc trang không chạy trên HTTPS | Cho phép camera trong cài đặt trình duyệt, hoặc chọn ảnh mã QR / gõ số hiệu |
| “Gói bí mật này … không có trong ví đang kết nối” | Gói của chứng chỉ khác, hoặc MetaMask đang chọn tài khoản khác | Chuyển MetaMask sang đúng ví đã nhận bằng |
| MetaMask báo không đủ ETH | Ví đơn vị / quản trị hết Sepolia ETH | Xin thêm từ faucet |

*Bảng B.2: Sự cố thường gặp và cách xử lý.*
